import { writeFile, mkdir } from 'node:fs/promises'
import { createWriteStream } from 'node:fs'
import { pipeline } from 'node:stream/promises'
import { encode, toSVG, toPNG } from 'qrcode-universal'
import { toPNGStream } from 'qrcode-universal/png'

const qr = encode(process.argv[2] || 'https://example.org/', { ecl: 'H' })
const options = {
  size: (qr.size + 8) * 12,
  gradient: { type:'linear', startColor:'#183c34', endColor:'#23598b' },
}
const out = new URL('./output/', import.meta.url)
await mkdir(out, { recursive: true })
await writeFile(new URL('code.svg', out), toSVG(qr, { ...options, idPrefix:'example' }))
await writeFile(new URL('code.png', out), await toPNG(qr, options))
await pipeline(toPNGStream(qr, options), createWriteStream(new URL('stream.png', out)))
console.log('Saved SVG, PNG and streamed PNG in examples/output/')
