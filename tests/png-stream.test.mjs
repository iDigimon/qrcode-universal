import test from 'node:test'
import assert from 'node:assert/strict'
import { Readable } from 'node:stream'
import { inflateSync } from 'node:zlib'
import { PNG } from 'pngjs'
import { encode } from 'qrcode-universal/core'
import { toPNG, toPNGStream } from 'qrcode-universal/png'

const symbol = encode('https://example.org/', { ecl: 'H' })
const gradient = { type: 'linear', startColor: '#012345', endColor: '#563404' }

test('stream chunks form a single zlib stream and match the standalone PNG', async () => {
  for (const compression of ['store', 'auto']) {
    for (const options of [{ size: 901, light: 'transparent' }, { size: 601, gradient }]) {
      const config = { compression, ...options }
      const bytes = []
      for await (const part of Readable.from(toPNGStream(symbol, config), { objectMode: false })) {
        bytes.push(part)
      }
      const file = Buffer.concat(bytes)
      const expected = await toPNG(symbol, config)
      const image = PNG.sync.read(file, { checkCRC: true })
      assert.deepEqual(image.data, PNG.sync.read(Buffer.from(expected)).data)
      const idats = [], tags = []
      for (let i = 8; i < file.length;) {
        const length = file.readUInt32BE(i)
        const name = file.toString('ascii', i + 4, i + 8)
        tags.push(name)
        if (name === 'IDAT') idats.push(file.subarray(i + 8, i + 8 + length))
        i += 12 + length
      }
      const extra = options.gradient ? [] : ['PLTE', 'tRNS']
      assert.deepEqual(tags, ['IHDR', ...extra, ...idats.map(() => 'IDAT'), 'IEND'])
      if (compression === 'store') {
        assert(idats.length > 1)
        assert(idats.every(data => data.length <= 65535 + 11))
      }
      const data = Buffer.concat(idats)
      const { engine } = inflateSync(data, { info: true })
      assert.equal(engine.bytesWritten, data.length, 'all IDAT data belongs to one zlib stream')
    }
  }
})

test('native compressor is demand-driven and cancelled when iteration stops', async () => {
  const Native = globalThis.CompressionStream
  let pulls = 0, cancelled = false, output
  try {
    globalThis.CompressionStream = class {
      constructor() {
        const transform = new TransformStream({
          transform(_, controller) {
            pulls++
            controller.enqueue(Uint8Array.of(1))
          },
        })
        output = transform.readable
        const getReader = output.getReader.bind(output)
        output.getReader = () => {
          const reader = getReader()
          const cancel = reader.cancel.bind(reader)
          reader.cancel = () => { cancelled = true; return cancel() }
          return reader
        }
        return transform
      }
    }
    for await (const part of toPNGStream(symbol, { size: 1024, gradient })) {
      if (Buffer.from(part).toString('ascii', 4, 8) === 'IDAT') {
        await new Promise(resolve => setImmediate(resolve))
        assert.equal(pulls, 1)
        break
      }
      assert.equal(output, undefined)
    }
    assert(cancelled)
    assert(!output.locked)
  } finally {
    globalThis.CompressionStream = Native
  }
})

test('invalid options reject before the first byte and compression failures terminate the stream', async () => {
  await assert.rejects(toPNGStream(symbol, { size: 2 }).next(), { code: 'INVALID_SIZE' })
  const Native = globalThis.CompressionStream
  try {
    globalThis.CompressionStream = class {
      constructor() {
        return new TransformStream({ transform() { throw new Error('interrupted') } })
      }
    }
    const tags = []
    await assert.rejects(async () => {
      for await (const part of toPNGStream(symbol)) tags.push(Buffer.from(part).toString('ascii', 4, 8))
    }, { code: 'PNG_ENCODE_FAILED' })
    assert.equal(tags.at(-1), 'IHDR')
  } finally {
    globalThis.CompressionStream = Native
  }
})

test('streamed PNG takes one logo snapshot on first read, before yielding the header', async () => {
  for (const compression of ['auto', 'store']) {
    const data = Buffer.alloc(20).subarray(7, 11)
    const src = { width: 1, height: 1, data }
    const options = { size: 296, logo: { src, width: 5 }, compression }
    const stream = toPNGStream(symbol, options)
    data.set([255, 0, 0, 255])
    const expected = PNG.sync.read(Buffer.from(await toPNG(symbol, options)))
    const chunks = [(await stream.next()).value]
    data.set([0, 0, 255, 255])
    src.width = 0
    for await (const part of stream) chunks.push(part)
    assert(PNG.sync.read(Buffer.concat(chunks)).data.equals(expected.data), 'logo pixels changed after the first read')
  }
})
