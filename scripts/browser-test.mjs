import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium, firefox, webkit } from 'playwright'
import { createServer } from 'vite'
import { PNG } from 'pngjs'
import jsQR from 'jsqr'
import { Resvg } from '@resvg/resvg-js'
import './offline-example.mjs'

const expected = 'https://example.org/'
const site = await createServer({ root:'examples', server:{ host:'127.0.0.1', port:0 }, logLevel:'warn' })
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
  const image = await page.getAttribute('#picture', 'src')
  for (const locale of locales) {
    await select.selectOption(locale)
    assert.equal(await lang(), locale)
    headings.add(await page.textContent('h1'))
    assert.equal(await page.getAttribute('#docs', 'href'), './docs/' + locale + '/')
    assert.equal(await page.getAttribute('#docs', 'hreflang'), locale)
    assert.equal(await page.getAttribute('#canvas', 'aria-label'), await page.getAttribute('#picture', 'alt'))
    assert.equal(await page.getAttribute('#picture', 'src'), image)
  }
  assert.equal(headings.size, locales.length)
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
  await page.reload()
  assert.equal(await select.inputValue(), 'auto')
  await page.waitForSelector('#saveSVG:enabled')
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
    for (const format of ['SVG','PNG']) {
      const [download] = await Promise.all([page.waitForEvent('download'), page.click('#save' + format)])
      const bytes = await readFile(await download.path())
      if (format === 'PNG') assert.equal(decode(PNG.sync.read(bytes)), expected)
      else {
        const svg = bytes.toString()
        assert.match(svg, /href="data:image\/png;base64,/)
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
