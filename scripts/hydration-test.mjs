// Run after pnpm build. Optional arguments select browser engines, e.g. chromium webkit.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { mock } from 'node:test'
import { build } from 'esbuild'
import { chromium, firefox, webkit } from 'playwright'
import { PNG } from 'pngjs'
import jsQR from 'jsqr'
import { renderToString as reactSSR } from 'react-dom/server'
import { renderToString as vueSSR } from '@vue/server-renderer'
import { view as react } from './hydration/react.mjs'
import { view as vue3 } from './hydration/vue3.mjs'
import { initial, updated, sizeFor } from './hydration/fixture.mjs'
import { qrcodegen } from '../dist/esm/core/vendor/qrcodegen.js'

// Match the published Vue 2 entry's peer in both the server renderer and the client bundle.
async function renderVue2() {
  const hooks = registerHooks({
    resolve: (name, context, next) => next(name === 'vue' ? 'vue2' : name, context),
  })
  try {
    const { view } = await import('./hydration/vue2.mjs')
    const { createRenderer } = await import('vue-server-renderer')
    return await createRenderer().renderToString(view())
  } finally {
    hooks.deregister()
  }
}

const fixtures = {}
for (const [name, render] of Object.entries({
  react: () => reactSSR(react()), vue3: () => vueSSR(vue3()), vue2: renderVue2,
})) {
  const counter = mock.method(qrcodegen.QrCode, 'encodeSegments')
  try {
    const html = await render()
    // Two SVG components and a single SVG preview. The placeholder skips encoding.
    assert.equal(counter.mock.callCount(), 3, name + ' server encoding count')
    fixtures[name] = html
    console.log(name, 'SSR', Buffer.byteLength(html), 'bytes,', counter.mock.callCount(), 'encodes')
  } finally {
    counter.mock.restore()
  }
}
const clients = {}
for (const name of Object.keys(fixtures)) {
  const { outputFiles } = await build({
    stdin: {
      contents: `import { mount } from './scripts/hydration/${name}.mjs'
        window.updateCode = mount(document.getElementById('app'))`,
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

async function verify(page, value, ssr = false) {
  const size = sizeFor(value)
  if (!ssr) {
    await page.waitForFunction(side => {
      const canvases = document.querySelectorAll('canvas')
      return document.querySelectorAll('svg').length === 2 && canvases.length === 2 &&
        [...canvases].every(c => !c.hidden && c.width === side * devicePixelRatio &&
          getComputedStyle(c).visibility === 'visible')
    }, size, { timeout: 5000 })
  }
  const images = await page.evaluate(async ({ ssr, size }) => {
    const check = (ok, msg) => { if (!ok) throw new Error(msg) }
    const svgs = [...document.querySelectorAll('svg')]
    const canvases = [...document.querySelectorAll('canvas')]
    check(svgs.length === (ssr ? 3 : 2) && canvases.length === 2, 'Unexpected component count')
    const nodes = [...svgs.slice(0, 2), ...canvases]
    if (ssr) window.originals = nodes
    else check(nodes.every((node, i) => node === window.originals[i]), 'Hydration replaced SSR nodes')
    check(canvases[0].hidden === ssr && !canvases[1].hidden, 'Incorrect placeholder visibility')
    check(canvases.every(c => c.style.width === size + 'px'), 'CSS dimensions changed')
    const ids = [...document.querySelectorAll('[id]')].map(n => n.id)
    check(ids.length === 1 + 2 * svgs.length && new Set(ids).size === ids.length, 'Duplicate or missing IDs')
    const pngs = []
    for (const svg of svgs) {
      const gradient = svg.querySelector('linearGradient, radialGradient')
      const clip = svg.querySelector('clipPath')
      check(svg.querySelector('path').getAttribute('stroke') === 'url(#' + gradient.id + ')', 'Foreign gradient')
      check(svg.querySelector('image').getAttribute('clip-path') === 'url(#' + clip.id + ')', 'Foreign clip')
      const img = new Image()
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg))
      await img.decode()
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = size
      canvas.getContext('2d').drawImage(img, 0, 0)
      pngs.push(canvas.toDataURL())
    }
    if (!ssr) for (const canvas of canvases) pngs.push(canvas.toDataURL())
    return pngs
  }, { ssr, size })
  for (const [i, png] of images.entries()) {
    const { width, height, data } = PNG.sync.read(Buffer.from(png.split(',')[1], 'base64'))
    assert.equal(width, ssr || i < 2 ? size : size * 2)
    assert.equal(height, width)
    assert.equal(jsQR(new Uint8ClampedArray(data), width, height)?.data, value, 'Unreadable or stale code ' + i)
  }
}

const engines = { chromium, firefox, webkit }
const selected = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(engines)
for (const engine of selected) {
  assert(Object.hasOwn(engines, engine), 'Unknown Playwright browser: ' + engine)
  const browser = await engines[engine].launch()
  try {
    for (const [name, html] of Object.entries(fixtures)) {
      const page = await browser.newPage({ deviceScaleFactor: 2 })
      const errors = []
      page.on('pageerror', error => errors.push(error.message))
      page.on('console', msg => {
        // Chromium suggests willReadFrequently for repeated logo pixel reads.
        if (msg.type() === 'warning' && msg.text().startsWith('Canvas2D: Multiple readback operations')) return
        if (['warning', 'error'].includes(msg.type())) errors.push(msg.text())
      })
      try {
        const start = performance.now()
        await page.setContent('<!doctype html><main id="app">' + html + '</main>')
        await verify(page, initial, true)
        // Includes Playwright, rasterization, PNG decoding and three JS QR reads.
        const elapsed = Math.round(performance.now() - start)
        await page.addScriptTag({ content: clients[name] })
        await verify(page, initial)
        await page.evaluate(value => window.updateCode(value), updated)
        await verify(page, updated)
        assert.deepEqual(errors, [])
        console.log(engine, browser.version(), name, 'SSR + hydration + update passed,',
          elapsed, 'ms to verify all initial SVGs')
      } catch (cause) {
        throw new Error([engine, name, ...errors].join(' '), { cause })
      } finally {
        await page.close()
      }
    }
  } finally {
    await browser.close()
  }
}
