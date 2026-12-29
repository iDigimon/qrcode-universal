// Run after pnpm build. All timings use the published module paths.
import { strict as assert } from 'node:assert'
import { execFileSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { cpus } from 'node:os'
import { performance } from 'node:perf_hooks'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'

const input = 'https://example.org/?id=' + '0123456789abcdef'.repeat(5)
const options = { version: 6, ecl: 'M', mask: 'auto' }
const size = 256
const times = []
const bytes = []

function report(task, samples) {
  samples.sort((a, b) => a - b)
  const rank = p => +samples[Math.ceil(p * samples.length) - 1].toFixed(3)
  times.push({ task, n: samples.length, p50_ms: rank(0.5), p95_ms: rank(0.95), max_ms: rank(1) })
}

function reportBytes(file, data) {
  bytes.push({ file, raw_B: Buffer.byteLength(data), gzip9_B: gzipSync(data, { level: 9 }).length })
}

async function measure(task, run, warmup = 10, count = 41) {
  const samples = []
  let result
  for (let i = -warmup; i < count; i++) {
    const start = performance.now()
    result = run()
    if (result instanceof Promise) result = await result
    const elapsed = performance.now() - start
    if (i >= 0) samples.push(elapsed)
  }
  report(task, samples)
  return result
}

function coldStarts() {
  const imports = [], encodes = []
  for (let i = 0; i < 20; i++) {
    const sample = execFileSync(process.execPath, [fileURLToPath(import.meta.url), '--cold'], { encoding: 'utf8' })
    const [load, firstEncode] = JSON.parse(sample)
    imports.push(load)
    encodes.push(firstEncode)
  }
  report('cold ESM root import', imports)
  report('first encode', encodes)
}

async function bundleSizes() {
  const { build } = await import('esbuild')
  for (const path of ['', '/core', '/advanced', '/svg', '/png', '/canvas', '/worker']) {
    const specifier = 'qrcode-universal' + path
    // Bundle the actual transitive graph, not just the small package facade.
    const result = await build({
      entryPoints: [fileURLToPath(import.meta.resolve(specifier))],
      bundle: true, write: false, format: 'esm', platform: 'browser', target: 'es2020',
      minify: true, legalComments: 'inline',
    })
    reportBytes(specifier + ' (min ESM)', result.outputFiles[0].contents)
  }
  reportBytes('browser IIFE', await readFile(new URL('../dist/qrcode-universal.iife.js', import.meta.url)))
}

async function main() {
  console.log(process.version, process.platform, process.arch, cpus()[0]?.model, 'zlib', process.versions.zlib)
  console.log('Cold samples use fresh processes, excluding Node startup. Warm samples discard 10 calls.')
  coldStarts()
  const { encode, toSVG, toPNG, drawCanvas } = await import('qrcode-universal')
  const { createCanvas, Path2D } = await import('@napi-rs/canvas')
  const initialRSS = process.memoryUsage().rss
  const qr = await measure('encode (auto)', () => encode(input, options))
  console.log(Buffer.byteLength(input), 'bytes, V' + qr.version, qr.ecl, qr.mode, 'auto mask', qr.mask, size + 'px')
  const fixed = { ...options, mask: qr.mask }
  await measure('encode (fixed, same mask)', () => encode(input, fixed))
  reportBytes('code.svg', await measure('SVG', () => toSVG(qr, { size })))
  for (const compression of ['auto', 'store']) {
    const png = await measure('PNG ' + compression, () => toPNG(qr, { size, compression }))
    reportBytes('code.png (' + compression + ')', png)
  }

  const surface = createCanvas(size, size)
  await measure('Canvas fillRect', () => drawCanvas(surface, qr, { size, path2D: 'off' }))
  await measure('Canvas rebuild Path2D', () => drawCanvas(surface, qr, { size, path2D: () => new Path2D() }))
  let builds = 0
  const path2D = () => { builds++; return new Path2D() }
  await measure('Canvas reuse Path2D', () => drawCanvas(surface, qr, { size, path2D }))
  assert.equal(builds, 1, 'Expected one cached path on the same surface and matrix')

  // Distinct 104-byte URLs. No I/O, async yields or retained files inside a batch.
  const batch = Array.from({ length: 32 }, (_, i) => input.slice(0, -2) + String(i).padStart(2, '0'))
  await measure('32 × encode + SVG (sync)', () => {
    for (const url of batch) toSVG(encode(url, options), { size })
  }, 10, 21)
  const peakRSS = process.resourceUsage().maxRSS * 1024
  console.table(times)
  const last = times.at(-1)
  console.log('Median batch throughput', Math.round(1000 * batch.length / last.p50_ms), 'symbols/s,',
    'longest synchronous batch', last.max_ms, 'ms')
  const mib = n => (n / 1024 ** 2).toFixed(1)
  console.log('RSS after imports', mib(initialRSS), 'MiB, process peak through warm runs', mib(peakRSS),
    'MiB (includes Node and native Canvas, excludes bundle analysis)')
  await bundleSizes()
  console.table(bytes)
}

if (process.argv[2] === '--cold') {
  const start = performance.now()
  const { encode } = await import('qrcode-universal')
  const loaded = performance.now()
  encode(input, options)
  console.log(JSON.stringify([loaded - start, performance.now() - loaded]))
} else {
  await main()
}
