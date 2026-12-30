import { layout } from '../internal/layout.js'
import { chunk, header, pack, scanlines, store, storedBlocks, type Raster } from '../png/encode.js'
import { raster } from '../png/raster.js'
import { QRError, type PNGBytes, type PNGOptions, type QRMatrix } from '../types.js'

export type { PNGBytes, PNGOptions, Color, Gradient, LogoOptions, LogoPixels } from '../types.js'

function prepare(qr: QRMatrix, options: PNGOptions, streaming = false) {
  const box = layout(qr, options)
  const { compression = 'auto' } = options
  if (compression !== 'auto' && compression !== 'store') {
    throw new QRError('INVALID_OPTION', 'Unsupported PNG compression')
  }
  const native = compression === 'auto' && typeof CompressionStream === 'function'
    && typeof ReadableStream === 'function'
  // Only a non-streamed store() consumes every scanline before returning.
  return { image: raster(qr, box, streaming || native), native }
}

async function* deflate(image: Raster) {
  const compressor = new CompressionStream('deflate')
  const batches = scanlines(image)
  const source = new ReadableStream<Uint8Array<ArrayBuffer>>({
    pull(controller) {
      const next = batches.next()
      if (next.done) controller.close()
      else controller.enqueue(next.value)
    },
    cancel() { batches.return() },
  }, { highWaterMark: 0 })
  const reader = source.pipeThrough(compressor).getReader()
  let finished = false
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) {
        finished = true
        return
      }
      if (value.length) yield value
    }
  } finally {
    try {
      if (!finished) await reader.cancel()
    } finally {
      reader.releaseLock()
    }
  }
}

/** Render a standalone PNG without DOM, Canvas, or Node-specific APIs. */
export async function toPNG(qr: QRMatrix, options: PNGOptions = {}): Promise<PNGBytes> {
  const { image, native } = prepare(qr, options)
  try {
    if (!native) return store(image)
    const chunks: Uint8Array[] = []
    let size = 0
    for await (const data of deflate(image)) {
      chunks.push(data)
      size += data.length
    }
    return pack(image, size, out => {
      let pos = 0
      for (const data of chunks) {
        out.set(data, pos)
        pos += data.length
      }
    })
  } catch {
    throw new QRError('PNG_ENCODE_FAILED', 'PNG encoding failed')
  }
}

/** Pull PNG bytes as needed. Breaking out of for-await also cancels the compressor. */
export async function* toPNGStream(qr: QRMatrix, options: PNGOptions = {}): AsyncGenerator<PNGBytes, void, unknown> {
  const { image, native } = prepare(qr, options, true)
  try {
    yield* header(image)
    const compressed = native ? deflate(image) : storedBlocks(image)
    for await (const data of compressed) yield chunk('IDAT', data)
    yield chunk('IEND')
  } catch {
    throw new QRError('PNG_ENCODE_FAILED', 'PNG encoding failed')
  }
}
