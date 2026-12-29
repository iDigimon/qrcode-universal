// Keep this check independent of node:test so it also runs on Node.js 17.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { createCanvas } from '@napi-rs/canvas'
import { Resvg } from '@resvg/resvg-js'
import jsQR from 'jsqr'
import { PNG } from 'pngjs'

assert.equal(process.versions.node.split('.')[0], process.argv[2], 'Unexpected Node.js major')
const text = '二维码🚀'
const options = {
  size: 296,
  gradient: { type: 'linear', startColor: '#192853', endColor: '#6a1c7d' },
  logo: { src: { width: 1, height: 1, data: Uint8Array.of(0, 64, 128, 255) }, width: 3 },
}

for (const [format, load] of [['ESM', path => import(path)], ['CommonJS', createRequire(import.meta.url)]]) {
  const { encode, toSVG, drawCanvas, toPNG } = await load('qrcode-universal')
  const { toPNGStream } = await load('qrcode-universal/png')
  const qr = encode(text, { ecl: 'H' })
  const check = (label, { data, pixels, width, height }) => {
    const decoded = jsQR(new Uint8ClampedArray(data ?? pixels), width, height)
    assert.equal(decoded?.data, text, `${format} ${label} failed to round-trip`)
  }

  check('SVG', new Resvg(toSVG(qr, { ...options, idPrefix: 'runtime' })).render())
  const canvas = createCanvas(1, 1)
  drawCanvas(canvas, qr, options)
  check('Canvas', canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height))
  check('PNG', PNG.sync.read(Buffer.from(await toPNG(qr, options))))
  const chunks = []
  for await (const chunk of toPNGStream(qr, options)) chunks.push(chunk)
  check('streamed PNG', PNG.sync.read(Buffer.concat(chunks)))
  console.log(process.version, format, 'SVG, Canvas, PNG and streamed PNG decoded')
}
