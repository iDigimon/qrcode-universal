import assert from 'node:assert/strict'
import { PNG } from 'pngjs'
import jsQR from 'jsqr'
import { initial, updated, sizeFor } from './fixture.mjs'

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

export async function verifyHydration(browser, html, client) {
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
    await page.addScriptTag({ content: client })
    await verify(page, initial)
    await page.evaluate(value => window.updateCode(value), updated)
    await verify(page, updated)
    assert.deepEqual(errors, [])
    return elapsed
  } finally {
    await page.close()
  }
}
