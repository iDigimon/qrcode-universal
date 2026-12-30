import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium, firefox, webkit } from 'playwright'
import { createServer } from 'vite'
import { PNG } from 'pngjs'
import jsQR from 'jsqr'
import { Resvg } from '@resvg/resvg-js'
import './offline-example.mjs'

const expected = 'https://example.org/'
const site = await createServer({
  root: 'examples', logLevel: 'warn',
  server: {
    host: '127.0.0.1', port: 0,
    // The document and worker must both opt in to shared-memory tests.
    headers: { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' },
  },
})
const engines = { chromium, firefox, webkit }
const selected = process.argv.slice(2)

function decode({width, height, data}) {
  return jsQR(new Uint8ClampedArray(data), width, height)?.data
}

async function checkLanguages(page, url) {
  const select = page.locator('#language')
  const lang = () => page.locator('html').getAttribute('lang')
  assert.equal(await select.inputValue(), 'auto')
  assert.equal(await lang(), 'zh-TW')
  const setLanguages = tags => page.evaluate(tags => {
    Object.defineProperty(navigator, 'languages', { configurable: true, value: tags })
    window.dispatchEvent(new Event('languagechange'))
  }, tags)
  for (const [tags, locale] of [
    [['zh-Hans-HK'], 'zh-CN'], [['zh-Hant'], 'zh-TW'], [['zh-MO'], 'zh-TW'],
    [['de-DE', 'fr-CA'], 'fr'], [['es-MX'], 'es'], [['ja-JP'], 'ja'], [['de-DE'], 'en'],
  ]) {
    await setLanguages(tags)
    assert.equal(await lang(), locale)
  }

  const locales = ['en', 'zh-CN', 'zh-TW', 'ja', 'fr', 'es']
  const headings = new Set()
  const logoLabels = new Set()
  const image = await page.getAttribute('#picture', 'src')
  for (const locale of locales) {
    await select.selectOption(locale)
    assert.equal(await lang(), locale)
    headings.add(await page.textContent('h1'))
    logoLabels.add(await page.textContent('label[for=logoSource]'))
    assert.equal(await page.getAttribute('#docs', 'href'), './docs/' + locale + '/')
    assert.equal(await page.getAttribute('#docs', 'hreflang'), locale)
    assert.equal(await page.getAttribute('#canvas', 'aria-label'), await page.getAttribute('#picture', 'alt'))
    assert.equal(await page.getAttribute('#picture', 'src'), image)
  }
  assert.equal(headings.size, locales.length)
  assert.equal(logoLabels.size, locales.length)
  await setLanguages(['fr'])
  assert.equal(await lang(), 'es')
  await page.goto(url + 'docs/')
  await page.waitForURL('**/docs/es/')
  await page.click('.cards a[href="recipes.html"]')
  await page.locator('article img').evaluate(img => img.decode())
  await page.click('details summary')
  await page.click('details a[lang="ja"]')
  await page.waitForURL('**/docs/ja/recipes.html')
  assert.equal(await lang(), 'ja')
  assert.equal(await page.locator('.chapters a').count(), 7)
  await page.click('.demo')
  await page.waitForSelector('#saveSVG:enabled')
  assert.equal(await lang(), 'ja')
  await select.selectOption('es')
  await page.goto(url)
  assert.equal(await lang(), 'es')
  await page.goto(url + '?lang=fr')
  assert.equal(await lang(), 'fr')
  await page.fill('#content', '')
  await page.waitForSelector('#warning:visible')
  const message = await page.textContent('#warning')
  await select.selectOption('auto')
  assert.equal(await lang(), 'zh-TW')
  assert.notEqual(await page.textContent('#warning'), message)
  assert.equal(await page.inputValue('#content'), '')
  // A reload may restore the empty form in Firefox. Start a fresh navigation.
  await page.goto(url)
  assert.equal(await select.inputValue(), 'auto')
  await page.waitForSelector('#saveSVG:enabled')
}

async function checkPreviewReuse(page, url) {
  // Instrument only the Vite test page. Observe the actual mask-selection entry.
  await page.evaluate(async () => {
    const module = performance.getEntriesByType('resource').find(entry => entry.name.includes('/vendor/qrcodegen.js'))
    const { qrcodegen } = await import(module.name)
    const { QrCode } = qrcodegen
    const original = QrCode.encodeSegments
    window.encodes = 0
    QrCode.encodeSegments = function (...args) {
      window.encodes++
      return original.apply(this, args)
    }
  })
  const count = () => page.evaluate(() => window.encodes)
  await page.fill('#content', 'CACHE-ME')
  await page.waitForSelector('#savePNG:enabled')
  const first = await count()
  assert.equal(first, 1)
  await page.selectOption('#size', '256')
  await page.locator('[value=canvas]').check()
  await page.locator('[value=radial]').check()
  await page.fill('#logoPadding', '0')
  await page.waitForSelector('#savePNG:enabled')
  assert.equal(await count(), first)
  await page.selectOption('#ecl', 'M')
  assert.equal(await count(), first + 1)
  await page.fill('#content', '')
  await page.waitForSelector('#warning:visible')
  await page.fill('#content', 'CACHE-ME')
  assert.equal(await count(), first + 2)

  await page.selectOption('#ecl', 'H')
  await page.fill('#content', 'a'.repeat(60))
  await page.waitForSelector('#warning:visible')
  assert.match(await page.textContent('#warning'), /中央/)
  const requests = []
  await page.route('**/blocked.svg', route => {
    requests.push(route.request().url())
    return route.abort()
  })
  await page.fill('#logoSource', './blocked.svg')
  await page.waitForSelector('#warning:visible')
  assert.match(await page.textContent('#warning'), /保留區域/)
  assert.deepEqual(requests, [])
  assert(await page.isDisabled('#saveSVG'))
  await page.uncheck('#logo')
  await page.waitForSelector('#saveSVG:enabled')
  assert.match(await page.textContent('#info'), /V7-H/)
  await page.goto(url + '?fresh')
  await page.waitForSelector('#saveSVG:enabled')
}

async function checkSharedWorker(page) {
  const results = await page.evaluate(async () => {
    const { generateBatch } = await import('/batch.js')
    const value = new Uint8Array(new SharedArrayBuffer(1024), 8, 3)
    value.set([65, 66, 67])
    // Two active requests and one queued. Reuse the caller's storage immediately.
    const result = generateBatch([value, value, value])
    value.fill(90)
    return (await result).map(file => [...file])
  })
  assert.deepEqual(results.map(bytes => decode(PNG.sync.read(Buffer.from(bytes)))), ['ABC', 'ABC', 'ABC'])
}

async function checkLogoSettings(page) {
  const svg = () => page.locator('#picture').evaluate(async img => (await fetch(img.src)).text())
  await page.fill('#content', 'A')
  assert.equal(await page.inputValue('#logoWidth'), '1')
  await page.fill('#content', expected)
  assert.equal(await page.inputValue('#logoWidth'), '3')
  await page.fill('#logoWidth', '2.5')
  assert.match(await page.textContent('#warning'), /正整數/)
  await page.fill('#logoWidth', '31')
  assert.match(await page.textContent('#warning'), /重疊/)
  await page.fill('#logoWidth', '5')
  await page.fill('#logoHeight', '4')
  await page.fill('#logoRadius', '3')
  assert(await page.isDisabled('#savePNG'))
  const message = await page.textContent('#warning')
  assert.match(message, /圓角/)
  await page.selectOption('#language', 'zh-CN')
  assert.match(await page.textContent('#warning'), /圆角/)
  assert.equal(await page.getByRole('spinbutton', { name: '宽度' }).inputValue(), '5')
  await page.fill('#logoRadius', '1')
  await page.fill('#logoPadding', '0')
  await page.waitForSelector('#saveSVG:enabled')
  assert.match(await svg(), /<rect transform="[^"]+" [^>]*width="5" height="5"/)
  await page.uncheck('#logoExcavate')
  assert(await page.isDisabled('#logoPadding'))
  // A superseded request must not replace the new URL's validation message.
  let release
  const pending = new Promise(resolve => { release = resolve })
  await page.route('**/pending.svg', async route => { await pending; return route.abort() })
  await Promise.all([page.waitForRequest('**/pending.svg'), page.fill('#logoSource', './pending.svg')])
  assert(await page.isDisabled('#saveSVG'))
  await page.fill('#logoSource', 'data:text/plain,invalid')
  release()
  await page.waitForSelector('#warning:visible')
  assert.match(await page.textContent('#warning'), /HTTPS/)
  await page.uncheck('#logo')
  assert(await page.isHidden('#logoSettings'))
  assert.doesNotMatch(await svg(), /<image/)
  assert(await page.isEnabled('#saveSVG'))
  await page.check('#logo')

  // A wildcard CORS response permits anonymous loads only.
  const src = 'https://images.example/mark.svg'
  await page.route(src, route => route.fulfill({
    contentType: 'image/svg+xml', headers: { 'Access-Control-Allow-Origin': '*' },
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="#ff00ff"/></svg>',
  }))
  await page.selectOption('#logoCrossOrigin', 'use-credentials')
  await page.fill('#logoSource', src)
  await page.waitForSelector('#warning:visible')
  assert.match(await page.textContent('#warning'), /CORS/)
  assert(await page.isDisabled('#saveSVG'))
  await page.selectOption('#logoCrossOrigin', 'anonymous')
  await page.waitForSelector('#savePNG:enabled')
  assert.doesNotMatch(await svg(), /<rect transform=/)
}

async function check(engine) {
  const browser = await engines[engine].launch()
  try {
    const page = await browser.newPage({ locale: 'zh-HK', viewport: { width: 1280, height: 860 } })
    page.setDefaultTimeout(20000)
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    const url = site.resolvedUrls.local[0]
    await page.goto(url)
    await page.waitForSelector('#saveSVG:enabled')
    await checkLanguages(page, url)
    await page.locator('#picture').evaluate(img => img.decode())
    if (process.env.QR_EXAMPLE_SCREENSHOT && engine === 'chromium') {
      await page.screenshot({path:process.env.QR_EXAMPLE_SCREENSHOT})
    }
    await checkPreviewReuse(page, url)
    await checkLogoSettings(page)
    if (engine === 'chromium') await checkSharedWorker(page)
    for (const format of ['SVG','PNG']) {
      const [download] = await Promise.all([page.waitForEvent('download'), page.click('#save' + format)])
      const bytes = await readFile(await download.path())
      if (format === 'PNG') {
        const png = PNG.sync.read(bytes)
        const center = (png.height / 2 * png.width + png.width / 2) * 4
        assert.deepEqual([...png.data.subarray(center, center + 4)], [255, 0, 255, 255])
        assert.equal(decode(png), expected)
      } else {
        const svg = bytes.toString()
        assert.match(svg, /href="data:image\/png;base64,/)
        assert.match(svg, /width="5" height="4" rx="1"/)
        assert.doesNotMatch(svg, /<rect transform=/)
        const rendered = new Resvg(svg).render()
        assert.equal(decode({ ...rendered, width:rendered.width, height:rendered.height, data:rendered.pixels }), expected)
      }
    }

    await page.locator('[value=radial]').check()
    await page.locator('[value=canvas]').check()
    await page.waitForSelector('#canvas:visible')
    const readCanvas = async () => {
      const uri = await page.locator('canvas').evaluate(c => c.toDataURL())
      return decode(PNG.sync.read(Buffer.from(uri.split(',')[1], 'base64')))
    }
    assert.equal(await readCanvas(), expected)
    await page.fill('#content','')
    await page.waitForSelector('#warning:visible')
    assert(await page.locator('#savePNG').isDisabled())
    await page.fill('#content','二维码🚀')
    await page.locator('[value=png]').check()
    await page.waitForSelector('#picture:visible')
    await page.locator('#picture').evaluate(img => img.decode())
    const parsed = await page.evaluate(async () => {
      const bytes = await (await fetch(document.querySelector('#picture').src)).arrayBuffer()
      return [...new Uint8Array(bytes)]
    })
    assert.equal(decode(PNG.sync.read(Buffer.from(parsed))), '二维码🚀')
    await page.setViewportSize({width:375,height:812})
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))

    const generated = await page.evaluate(async () => {
      const {generateBatch} = await import('/batch.js')
      const files = await generateBatch(['first', 'second'])
      return files.map(file => [...file])
    })
    assert.deepEqual(generated.map(data => decode(PNG.sync.read(Buffer.from(data)))), ['first','second'])
    await page.goto(new URL('../examples/vanilla.html', import.meta.url).href)
    await page.selectOption('#language', 'ja')
    assert.equal(await page.getAttribute('html', 'lang'), 'ja')
    assert.equal(await readCanvas(),expected)
    // Playwright WebKit's offline switch blocks even file: navigation. Reject
    // and count actual network requests while allowing local data: and blob:.
    const requests = []
    await page.route(/^https?:\/\//, route => {
      requests.push(route.request().url())
      return route.abort()
    })
    await page.goto(new URL('../examples/output/playground.html', import.meta.url).href)
    await page.waitForSelector('#savePNG:enabled')
    await page.locator('#picture').evaluate(img => img.decode())
    assert.equal(await page.inputValue('#logoSource'), './mark.svg')
    await page.fill('#logoSource', 'http://invalid.example/logo.svg')
    await page.waitForSelector('#warning:visible')
    await page.fill('#logoSource', './mark.svg')
    await page.fill('#content', '离线演示 🚀')
    await page.locator('[value=canvas]').check()
    await page.waitForSelector('#canvas:visible')
    await page.selectOption('#language', 'es')
    assert.equal(await page.getAttribute('html', 'lang'), 'es')
    assert.equal(await readCanvas(), '离线演示 🚀')
    const [file] = await Promise.all([page.waitForEvent('download'), page.click('#savePNG')])
    assert.equal(decode(PNG.sync.read(await readFile(await file.path()))), '离线演示 🚀')
    assert.deepEqual(requests, [])
    assert.deepEqual(errors, [])
    console.log(engine, browser.version(), 'Vite, downloads, worker, IIFE and offline demo passed')
  } finally {
    await browser.close()
  }
}

try {
  await site.listen()
  for (const engine of selected.length ? selected : Object.keys(engines)) await check(engine)
} finally {
  await site.close()
}
