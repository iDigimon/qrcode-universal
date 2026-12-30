import test from 'node:test'
import assert from 'node:assert/strict'
import { inflateSync } from 'node:zlib'
import { PNG } from 'pngjs'
import jsQR from 'jsqr'
import { encode } from 'qrcode-universal/core'
import { toPNG } from 'qrcode-universal/png'
import { getSVGParts } from 'qrcode-universal/svg'

const text = 'https://example.org/'
const symbol = encode(text, { ecl: 'H', version: 3 })
const white = [255, 255, 255, 255]
const blank = [0, 0, 0, 0]

function parse(bytes) {
  assert(bytes instanceof Uint8Array)
  assert.equal(bytes.byteLength, bytes.buffer.byteLength)
  const file = Buffer.from(bytes.buffer)
  const image = PNG.sync.read(file, { checkCRC: true })
  const chunks = {}
  for (let i = 8; i < file.length;) {
    const len = file.readUInt32BE(i)
    const name = file.toString('ascii', i + 4, i + 8)
    assert(!chunks[name])
    chunks[name] = file.subarray(i + 8, i + 8 + len)
    i += len + 12
  }
  const raw = inflateSync(chunks.IDAT) // zlib verifies the Adler-32 trailer
  const stride = raw.length / image.height
  assert(Number.isInteger(stride))
  for (let i = 0; i < raw.length; i += stride) assert.equal(raw[i], 0)
  return { image, chunks, raw, stride }
}

function pixel({ width, data }, x, y) {
  const i = 4 * (width * y + x)
  return Array.from(data.subarray(i, i + 4))
}

function decode({ data, width, height }) {
  // Composite transparent pixels onto white, as for display on a light page.
  const rgba = new Uint8ClampedArray(data)
  for (let i = 0; i < rgba.length; i += 4) {
    const a = rgba[i + 3] / 255
    for (let j = i; j < i + 3; j++) rgba[j] = a * rgba[j] + (1 - a) * 255
    rgba[i + 3] = 255
  }
  return jsQR(rgba, width, height)?.binaryData
}

test('1-bit grayscale and indexed PNGs keep module geometry and zero row padding', async () => {
  const size = 257, k = 6, origin = 41
  const fg = [18, 52, 86, 255], bg = [254, 253, 252, 255]
  for (const [options, type, dark, light, extra] of [
    [{ light: '#FFFFFF' }, 0, [0, 0, 0, 255], white, []],
    [{ dark: '#123456', light: '#fefdfc' }, 3, fg, bg, ['PLTE']],
    [{ dark: '#123456', light: 'transparent' }, 3, fg, blank, ['PLTE', 'tRNS']],
  ]) {
    const { image, chunks, raw, stride } = parse(await toPNG(symbol, { size, ...options }))
    const stored = parse(await toPNG(symbol, { size, ...options, compression: 'store' }))
    assert.deepEqual(stored.raw, raw)
    assert.equal(image.width, size)
    assert.equal(image.height, size)
    assert.equal(image.depth, 1)
    assert.equal(image.colorType, type)
    assert.deepEqual(Object.keys(chunks), ['IHDR', ...extra, 'IDAT', 'IEND'])
    if (type === 3) assert.deepEqual([...chunks.PLTE], [...light.slice(0, 3), ...dark.slice(0, 3)])
    if (chunks.tRNS) assert.deepEqual([...chunks.tRNS], [0])
    assert.equal(stride, 1 + Math.ceil(size / 8))
    for (let y = 0; y < size; y++) {
      assert.equal(raw[(y + 1) * stride - 1] & 127, 0)
      for (let x = 0; x < size; x++) {
        const c = Math.floor((x - origin) / k), r = Math.floor((y - origin) / k)
        const on = c >= 0 && c < 29 && r >= 0 && r < 29 && symbol.get(c, r)
        const expected = on ? dark : light
        const pos = 4 * (size * y + x)
        for (let i = 0; i < 4; i++) assert.equal(image.data[pos + i], expected[i])
      }
    }
    assert.deepEqual(decode(image), [...Buffer.from(text)])
  }
})

test('stored zlib blocks below, at and above 65535 bytes with rectangular SVG logo', () => {
  // 64 RGBA pixels + filter = 257 bytes, times 255 rows = exactly 65535.
  for (const height of [254, 255, 256, 510]) {
    const data = Uint8Array.from({ length: 256 * height }, (_, i) => i % 255)
    const { logo } = getSVGParts(symbol, { logo: { src: { width: 64, height, data } } })
    const file = Buffer.from(logo.href.split(',')[1], 'base64')
    const { image, chunks: { IDAT } } = parse(file)
    assert.deepEqual(image.data, Buffer.from(data))
    assert.deepEqual([...IDAT.subarray(0, 2)], [0x78, 1])
    let cursor = 2
    for (let left = 257 * height; left > 0; left -= 65535) {
      const n = Math.min(left, 65535)
      assert.equal(IDAT[cursor], left <= 65535 ? 1 : 0)
      assert.equal(IDAT.readUInt16LE(cursor + 1), n)
      assert.equal(IDAT.readUInt16LE(cursor + 3), 65535 - n)
      cursor += 5 + n
    }
    assert.equal(cursor + 4, IDAT.length)
  }
})

test('per-pixel gradients, logo clipping and alpha coexist in RGB and RGBA PNGs', async () => {
  const src = { width: 1, height: 1, data: new Uint8ClampedArray([255, 0, 0, 128]) }
  for (const type of ['linear', 'radial']) {
    for (const light of ['#ffffff', 'transparent']) {
      const options = {
        size: 296, light, gradient: { type, startColor: '#003264', endColor: '#640032' },
        logo: { src, width: 5, borderRadius: 2 },
      }
      const { image, raw, stride } = parse(await toPNG(symbol, options))
      const stored = parse(await toPNG(symbol, { ...options, compression: 'store' }))
      assert.deepEqual(stored.raw, raw)
      const alpha = light === 'transparent'
      assert.equal(image.colorType, alpha ? 6 : 2)
      assert.equal(image.depth, 8)
      assert.equal(stride, 1 + 296 * (alpha ? 4 : 3))
      assert.deepEqual(pixel(image, 0, 0), alpha ? blank : white)
      assert.deepEqual(pixel(image, 120, 120), white) // opaque plate
      assert.deepEqual(pixel(image, 128, 128), white) // clipped corner
      assert.deepEqual(pixel(image, 148, 148), [255, 127, 127, 255])
      for (let y = 32; y < 264; y += 3) {
        for (let x = 32; x < 264; x += 3) {
          if (x >= 120 && x < 176 && y >= 120 && y < 176) continue
          const on = symbol.get(Math.floor(x / 8) - 4, Math.floor(y / 8) - 4)
          const u = (x - 31.5) / 232, v = (y - 31.5) / 232
          const t = type === 'linear' ? (u + v) / 2 : Math.min(1, 2 * Math.hypot(u - 0.5, v - 0.5))
          const rgb = [Math.round(100 * t), Math.round(50 - 50 * t), Math.round(100 - 50 * t)]
          assert.deepEqual(pixel(image, x, y), on ? [...rgb, 255] : alpha ? blank : white)
        }
      }
      assert.deepEqual(decode(image), [...Buffer.from(text)])
    }
  }
})

test('logo keeps aspect ratio and composites over the matrix without a plate', async () => {
  const src = { width: 2, height: 1, data: Uint8Array.of(255, 0, 0, 128, 0, 0, 255, 128) }
  const logo = { src, width: 5, excavate: false, padding: 200 }
  const { image } = parse(await toPNG(symbol, { size: 296, logo, light: 'transparent' }))
  const black = [0, 0, 0, 255]
  for (let y = 128; y < 168; y++) {
    for (let x = 128; x < 168; x++) {
      const on = symbol.get(Math.floor(x / 8) - 4, Math.floor(y / 8) - 4)
      const expected = y < 138 || y >= 158 ? (on ? black : blank)
        : [x < 148 ? (on ? 128 : 255) : 0, 0, x >= 148 ? (on ? 128 : 255) : 0, on ? 255 : 128]
      assert.deepEqual(pixel(image, x, y), expected)
    }
  }
})

test('Unicode text and binary views round-trip via independent PNG and QR decoders', async () => {
  const bytes = Uint8Array.of(9, 255, 0, 246, 0, 15, 9).subarray(1, 6)
  for (const payload of ['二维码 🚀', bytes]) {
    const { image } = parse(await toPNG(encode(payload)))
    assert.deepEqual(decode(image), [...Buffer.from(payload)])
  }
})

test('auto uses native deflate, falls back only when absent, and reports stream errors', async () => {
  const stored = await toPNG(symbol, { compression: 'store' })
  const Native = globalThis.CompressionStream
  try {
    globalThis.CompressionStream = undefined
    assert.deepEqual(await toPNG(symbol), stored)
    globalThis.CompressionStream = class {
      constructor(format) {
        assert.equal(format, 'deflate')
        return new TransformStream({ transform() { throw new Error('compression interrupted') } })
      }
    }
    await assert.rejects(toPNG(symbol), { name: 'QRError', code: 'PNG_ENCODE_FAILED' })
    assert.deepEqual(await toPNG(symbol, { compression: 'store' }), stored)
  } finally {
    globalThis.CompressionStream = Native
  }
  if (Native) assert((await toPNG(symbol)).length < stored.length)
})

test('invalid options and unsafe logo placements reject through the asynchronous API', async () => {
  const src = { width: 1, height: 1, data: Uint8Array.of(255, 10, 20, 255) }
  for (const options of [
    { compression: null }, { compression: 'gzip' }, { logo: { src: 'https://example.org/' } },
    { logo: { src: { ...src, height: 2 } } }, { logo: { src, borderRadius: 100 } },
  ]) await assert.rejects(toPNG(symbol, options), { code: 'INVALID_OPTION' })
  await assert.rejects(toPNG(symbol, { size: 4097 }), { code: 'INVALID_SIZE' })
  await assert.rejects(toPNG(encode(text, { version: 7 }), { logo: { src } }), { code: 'LOGO_OVERLAP' })
  await assert.rejects(toPNG(symbol, { logo: { src, x: 0 } }), { code: 'LOGO_OVERLAP' })
})

test('standalone PNG takes its logo pixels and dimensions at call time', async () => {
  for (const compression of ['store', 'auto']) {
    for (const [width, height] of [[1, 1], [101, 83]]) {
      const data = new Uint8ClampedArray(width * height * 4)
      for (let i = 0; i < width * height; i++) {
        data.set([255, i % width, Math.floor(i / width), 255], 4 * i)
      }
      const src = { width, height, data }
      const options = { size: 296, logo: { src, width: 3 } }
      const reference = parse(await toPNG(symbol, { ...options, compression: 'store' }))
      const file = toPNG(symbol, { ...options, compression })
      data.fill(0)
      src.height = 0
      const { image } = parse(await file)
      assert(image.data.equals(reference.image.data), 'logo pixels changed after toPNG returned')
      assert.deepEqual(pixel(image, 148, 148), [255, width === 1 ? 0 : 52, height === 1 ? 0 : 43, 255])
      assert.deepEqual(decode(image), [...Buffer.from(text)])
    }
  }
})
