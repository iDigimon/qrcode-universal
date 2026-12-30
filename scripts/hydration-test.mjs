// Run after pnpm build. Optional arguments select browser engines, e.g. chromium webkit.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { mock } from 'node:test'
import { build } from 'esbuild'
import { chromium, firefox, webkit } from 'playwright'
import { PNG } from 'pngjs'
import { verifyHydration } from './hydration/verify.mjs'
import { renderToString as reactSSR } from 'react-dom/server'
import { shallowRef } from 'vue'
import { renderToString as vueSSR } from '@vue/server-renderer'
import { view as react } from './hydration/react.mjs'
import { view as vue3 } from './hydration/vue3.mjs'
import { external, initial } from './hydration/fixture.mjs'
import { qrcodegen } from '../dist/esm/core/vendor/qrcodegen.js'

// Match the published Vue 2 entry's peer in both the server renderer and the client bundle.
async function renderVue2(value) {
  const hooks = registerHooks({
    resolve: (name, context, next) => next(name === 'vue' ? 'vue2' : name, context),
  })
  try {
    const { view } = await import('./hydration/vue2.mjs')
    const { createRenderer } = await import('vue-server-renderer')
    return await createRenderer().renderToString(view(value))
  } finally {
    hooks.deregister()
  }
}

const fixtures = {}
for (const [name, render] of Object.entries({
  react: value => reactSSR(react(value)),
  vue3: value => vueSSR(vue3(shallowRef(value))),
  vue2: renderVue2,
})) {
  const counter = mock.method(qrcodegen.QrCode, 'encodeSegments')
  try {
    const html = await render(initial)
    // Two SVG components and a single SVG preview. The placeholder skips encoding.
    assert.equal(counter.mock.callCount(), 3, name + ' server encoding count')
    console.log(name, 'SSR', Buffer.byteLength(html), 'bytes,', counter.mock.callCount(), 'encodes')
    fixtures[name] = { html, logos: await render(external) }
  } finally {
    counter.mock.restore()
  }
}
const clients = {}
for (const name of Object.keys(fixtures)) {
  const { outputFiles } = await build({
    stdin: {
      contents: `import { mount } from './scripts/hydration/${name}.mjs'
        window.updateCode = mount(document.getElementById('app'), window.initialPayload)`,
      resolveDir: process.cwd(),
    },
    bundle: true, platform: 'browser', write: false, format: 'iife',
    alias: name === 'vue2' ? { vue: 'vue2' } : {},
    define: {
      'process.env.NODE_ENV': '"development"',
      __VUE_OPTIONS_API__: 'true', __VUE_PROD_DEVTOOLS__: 'false',
      __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'true',
    },
  })
  clients[name] = outputFiles[0].text
}

// Complete the initial image requests before any framework listeners attach.
// A fresh page keeps expected network failures separate from hydration warnings.
async function verifyExternalLogos(browser, html, client) {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  try {
    await page.route('**/*', route => {
      if (route.request().isNavigationRequest()) {
        return route.fulfill({ contentType: 'text/html', body: '<!doctype html><main id="app">' + html + '</main>' })
      }
      if (route.request().url().endsWith('/ok.svg')) {
        return route.fulfill({ contentType: 'image/svg+xml', body:
          '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="#ff00ff"/></svg>' })
      }
      return route.fulfill({ status: 404, body: '' })
    })
    await page.addInitScript(value => {
      window.initialPayload = value
      window.reports = []
      document.addEventListener('error', event => {
        if (event.target.localName === 'image') window.failedImage = event.target.getAttribute('href')
      }, true)
    }, external)
    await page.goto('https://example.org/')
    await page.waitForFunction(() => window.failedImage === '/missing.svg', null, { timeout: 5000 })
    const verifyLogo = async () => {
      const { width, height, data } = PNG.sync.read(await page.locator('svg').first().screenshot())
      const center = (Math.floor(height / 2) * width + Math.floor(width / 2)) * 4
      assert.deepEqual([...data.subarray(center, center + 4)], [255, 0, 255, 255])
    }
    await verifyLogo()
    assert.equal(await page.locator('rect[transform]').count(), 2)
    await page.addScriptTag({ content: client })
    await page.waitForFunction(() => window.reports.length && document.querySelectorAll('image').length === 1,
      null, { timeout: 5000 })
    assert.deepEqual(await page.evaluate(() => window.reports), [['/missing.svg', 'LOGO_LOAD_FAILED']])
    await verifyLogo()
    assert.equal(await page.getAttribute('image', 'href'), '/ok.svg')
    assert.equal(await page.locator('clipPath').count(), 1)
    assert.equal(await page.locator('rect[transform]').count(), 1)
    assert.equal(await page.locator('path').count(), 2)
    assert.deepEqual(errors, [])
  } finally {
    await page.close()
  }
}

const engines = { chromium, firefox, webkit }
const selected = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(engines)
for (const engine of selected) {
  assert(Object.hasOwn(engines, engine), 'Unknown Playwright browser: ' + engine)
  const browser = await engines[engine].launch()
  try {
    for (const [name, { html, logos }] of Object.entries(fixtures)) {
      try {
        const elapsed = await verifyHydration(browser, html, clients[name])
        await verifyExternalLogos(browser, logos, clients[name])
        console.log(engine, browser.version(), name, 'SSR + hydration + update + external logos passed,',
          elapsed, 'ms to verify all initial SVGs')
      } catch (cause) {
        throw new Error([engine, name].join(' '), { cause })
      }
    }
  } finally {
    await browser.close()
  }
}
