import test from 'node:test'
import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'
import { createCanvas, Path2D } from '@napi-rs/canvas'
import { Resvg } from '@resvg/resvg-js'
import jsQR from 'jsqr'
import { PNG } from 'pngjs'
import { encode, toSVG, drawCanvas, toPNG, QRError } from 'qrcode-universal'
import { getSVGParts } from 'qrcode-universal/svg'
import { loadLogo } from 'qrcode-universal/browser'
import { forEachDarkRun } from '../dist/esm/internal/runs.js'

const text = 'https://example.org/'
const qr = encode(text, { ecl: 'H' })
const logo = { src: { width: 2, height: 2, data: new Uint8Array([
  20, 40, 80, 255, 40, 80, 120, 255, 25, 55, 155, 255, 72, 55, 120, 255,
]) }, width: 5, borderRadius: 1 }
const canvas = createCanvas(1, 1)
const factory = () => new Path2D()
function raster(options) {
  const rendered = new Resvg(toSVG(qr, options)).render()
  return Buffer.from(rendered.pixels)
}
function paint(options) {
  drawCanvas(canvas, qr, options)
  return Buffer.from(canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data)
}
function read(pixels, size) {
  assert.equal(jsQR(new Uint8ClampedArray(pixels), size, size)?.data, text)
}
const hasCode = code => error => error instanceof QRError && error.code === code

test('run scanning flushes row ends, skips empty rows, handles isolated cells', () => {
  const out = []
  forEachDarkRun({ size: 4, get: (x, y) => ['1111','0000','1001','0101'][y][x] === '1' },
    (...run) => out.push(run))
  assert.deepEqual(out, [[0,0,4],[0,2,1],[3,2,1],[1,3,1],[3,3,1]])
})

test('integer layouts agree at every pixel, including odd remainder, color and DPR', async () => {
  for (const size of [37, 38, 256, 257, 296, 320]) {
    const style = { size, dark: '#102051', light: '#f4f6fc' }
    const png = PNG.sync.read(Buffer.from(await toPNG(qr, style)))
    const direct = paint({ ...style, path2D: 'off' })
    const path = paint({ ...style, path2D: factory })
    assert.deepEqual(direct, path)
    assert.deepEqual(direct, png.data)
    assert.deepEqual(direct, raster(style))
    if (size >= 256) read(path, size)
  }
  for (const ratio of [1, 1.25, 2, 3]) {
    const data = paint({ pixelRatio: ratio })
    assert.equal(canvas.width, Math.round(256*ratio))
    assert.deepEqual(data, raster({ size: canvas.width }))
  }
  assert.equal(getSVGParts(encode('123')).origin, 44)
  assert.equal(getSVGParts(qr, {size:4096}).size, 4096)
  paint({ light: 'transparent' })
  assert.equal(canvas.getContext('2d').getImageData(1, 1, 1, 1).data[3], 0)
})

test('the padded default logo on version 1 scans in all three outputs', async () => {
  const matrix = encode('A', { version: 1, ecl: 'H' })
  const options = { size: 232, logo: { src: logo.src } }
  const svg = new Resvg(toSVG(matrix, options)).render()
  const png = PNG.sync.read(Buffer.from(await toPNG(matrix, options)))
  const surface = createCanvas(1, 1)
  drawCanvas(surface, matrix, options)
  const image = surface.getContext('2d').getImageData(0, 0, 232, 232)
  for (const pixels of [svg.pixels, png.data, image.data]) {
    assert.equal(jsQR(new Uint8ClampedArray(pixels), 232, 232)?.data, 'A')
  }
})

for (const type of ['linear', 'radial']) {
  test(type + ' gradient and clipped logo survive SVG, Canvas and PNG decoding', async () => {
    const size = 296
    const options = { size, gradient: { type, startColor: '#192853', endColor: '#6a1c7d' },
      idPrefix: 'ticket:码', logo }
    const svg = toSVG(qr, options)
    assert.match(svg, /stroke="url\(#qr-7469636b65743ae7a081-fg\)"/)
    assert.match(svg, /clip-path="url\(#qr-7469636b65743ae7a081-clip\)"/)
    assert.match(svg, /href="data:image\/png;base64,/)
    assert.equal(svg, toSVG(qr, options))
    const png = PNG.sync.read(Buffer.from(await toPNG(qr, options))).data
    const vector = raster(options)
    const path = paint({ ...options, path2D: factory })
    const fallback = paint({ ...options, path2D: 'off' })
    for (const data of [path, vector, png, fallback]) {
      read(data, size)
      for (let y = 4; y < size; y += 8) for (let x = 4; x < size; x += 8) {
        const i = (y*size+x)*4
        if (Math.abs(x-148) < 20 && Math.abs(y-148) < 20) continue // filtered image
        for (let c = 0; c < 4; c++) assert(Math.abs(data[i+c] - png[i+c]) <= 3)
      }
      const center = (size * 140 + 140) * 4
      assert(data[center] < 110 && data[center+3] === 255)
    }
    assert.equal(encode(text, { ecl:'H' }).get(14,14), qr.get(14,14))
  })
}

test('the renderer validates before resizing or allocating an image', async () => {
  for (const [options, code] of [
    ...[0,-1,36,1.25,Infinity,NaN,4097].map(size => [{size}, 'INVALID_SIZE']),
    [{margin: 3}, 'INVALID_OPTION'], [{margin: 4.2}, 'INVALID_OPTION'],
    [{margin: 1e12}, 'INVALID_SIZE'], [{dark: '#fff'}, 'INVALID_OPTION'],
    [{light:'#AbCdeF', dark:'#abcdef'}, 'INVALID_OPTION'],
    [{dark:'url(#fg)'}, 'INVALID_OPTION'],
    [{gradient:{type:'linear',startColor:'#FFFFFF',endColor:'#112233'}},'INVALID_OPTION'],
    [{logo:{...logo, x:0, y:0}},'LOGO_OVERLAP'],
    [{logo:{...logo, x:-1}},'LOGO_OVERLAP'],
    [{logo:{...logo, borderRadius:5}},'INVALID_OPTION'],
    [{logo:{src:{width:20,height:20,data:new Uint8Array(1)}}},'INVALID_OPTION'],
  ]) {
    const before = canvas.width
    assert.throws(() => drawCanvas(canvas, qr, options), hasCode(code))
    assert.equal(canvas.width, before)
    assert.throws(() => toSVG(qr, options), hasCode(code))
    await assert.rejects(toPNG(qr, options), hasCode(code))
  }
  assert.throws(() => toSVG(encode('abc',{version:7}), {logo}), hasCode('LOGO_OVERLAP'))
  assert.throws(() => toSVG(qr,{logo}), hasCode('SVG_ID_REQUIRED'))
  assert.throws(() => drawCanvas(canvas,qr,{pixelRatio:0}), hasCode('INVALID_OPTION'))
  assert.throws(() => drawCanvas({getContext:()=>null},qr), hasCode('CANVAS_UNAVAILABLE'))
  assert.throws(() => drawCanvas({getContext(){throw new DOMException('', 'InvalidStateError')}},qr),
    hasCode('CANVAS_UNAVAILABLE'))
  assert.throws(() => toSVG(qr,[]), hasCode('INVALID_OPTION'))
  assert.throws(() => drawCanvas(canvas,qr,{path2D:true}), hasCode('INVALID_OPTION'))
  assert.throws(() => drawCanvas(canvas,qr,{logo:{src:'/logo.png'}}),hasCode('INVALID_OPTION'))
})

test('external image sources are validated and escaped; browser helpers are inert on import', async () => {
  const href = '/logo.png?a=1&b=2'
  const svg = toSVG(qr, { logo: {src:href} })
  assert.match(svg,/href="\/logo.png\?a=1&amp;b=2"/)
  assert(!svg.includes('<defs'))
  assert(!svg.includes(text))
  for (const src of ['javascript:x', 'data:text/html,hello', '//example.org', 'http://example.org', 'a" x="b', '<svg/>']) {
    assert.throws(() => toSVG(qr,{logo:{src}}),hasCode('INVALID_OPTION'))
    await assert.rejects(loadLogo(src),hasCode('INVALID_OPTION'))
  }
  await assert.rejects(loadLogo(href),hasCode('LOGO_LOAD_FAILED'))
})

test('Path2D caches a single entry, rebuilds changed geometry and falls back cleanly', () => {
  let count = 0
  const path2D = () => { count++; return new Path2D() }
  paint({ path2D })
  paint({ path2D, dark: '#203040', logo })
  assert.equal(count,1)
  paint({ path2D, pixelRatio: 2 })
  drawCanvas(canvas, encode('new content'), { path2D, pixelRatio: 2 })
  assert.equal(count,3)
  const expected = paint({path2D: 'off'})
  assert.deepEqual(paint({path2D: () => { throw new TypeError('incompatible') }}), expected)
  assert.deepEqual(paint({path2D: () => ({ rect() {} })}), expected)
  assert.throws(() => paint({path2D: () => { throw new Error('oops') }}), /oops/)
})

test('PNG and Canvas logos have the expected half-open pixel bounds on both axes', async () => {
  const matrix = encode('demo', { version: 2, ecl: 'H' })
  for (const [size, width, height, x, y, left, top, w, h] of [
    // Scale 7, origin 40. Both edges fall exactly at physical pixel centers.
    [256, 100, 100, undefined, undefined, 113, 113, 28, 28],
    [264, 200, 100, 10.25, 10.75, 114, 126, 32, 16],
    [198, 100, 200, 11, 10.5, 96, 87, 12, 24],
  ]) {
    const data = Buffer.alloc(4 * width * height, Buffer.from([255, 0, 0, 255]))
    const options = { size, logo: { src: { width, height, data }, width: 4, x, y, excavate: false } }
    const png = PNG.sync.read(Buffer.from(await toPNG(matrix, options))).data
    drawCanvas(canvas, matrix, options)
    const bitmap = canvas.getContext('2d').getImageData(0, 0, size, size).data
    for (const pixels of [png, bitmap]) {
      let count = 0
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i] !== 255 || pixels[i + 1] !== 0) continue
        const col = i / 4 % size, row = Math.floor(i / 4 / size)
        assert(col >= left && col < left + w && row >= top && row < top + h, 'unexpected logo pixel')
        count++
      }
      assert.equal(count, w * h)
      assert.equal(jsQR(new Uint8ClampedArray(pixels), size, size)?.data, 'demo')
    }
  }
})

test('all renderers accept cross-realm RGBA byte views and reject other view types', async () => {
  for (const kind of ['Uint8Array', 'Uint8ClampedArray']) {
    const data = runInNewContext(kind + '.of(255, 0, 0, 255)')
    const style = { size: 296, logo: { src: { width: 1, height: 1, data }, width: 3 } }
    const png = PNG.sync.read(Buffer.from(await toPNG(qr, style))).data
    for (const pixels of [raster(style), paint(style), png]) {
      read(pixels, 296)
      const center = (296 * 148 + 148) * 4
      assert.deepEqual([...pixels.subarray(center, center + 4)], [255, 0, 0, 255])
    }
  }
  const wrong = runInNewContext('new Uint16Array(4)')
  Object.defineProperty(wrong, Symbol.toStringTag, { value: 'Uint8Array' })
  assert.throws(() => encode(wrong), hasCode('INVALID_INPUT'))
  const empty = Object.defineProperty(new Uint8Array(), 'length', { value: 4 })
  for (const data of [wrong, empty, new Int8Array(4), new DataView(new ArrayBuffer(4))]) {
    const style = { logo: { src: { width: 1, height: 1, data } } }
    assert.throws(() => raster(style), hasCode('INVALID_OPTION'))
    assert.throws(() => paint(style), hasCode('INVALID_OPTION'))
    await assert.rejects(toPNG(qr, style), hasCode('INVALID_OPTION'))
  }
})
