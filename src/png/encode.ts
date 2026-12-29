import type { LogoPixels } from '../types.js'

export interface Raster {
  width: number
  height: number
  type: 0 | 2 | 3 | 6
  palette?: Uint8Array
  transparent?: boolean
  drawRow(y: number, row: Uint8Array): void
}

const maxBlock = 65535

function stride({ width, type }: Raster) {
  // One zero filter byte starts each scanline.
  return 1 + (type === 6 ? 4 * width : type === 2 ? 3 * width : Math.ceil(width / 8))
}

/** Keep only a small batch of raw pixels live during compression. */
export function* scanlines(image: Raster) {
  const bytes = stride(image)
  const batch = Math.max(1, Math.floor(maxBlock / bytes))
  for (let y = 0; y < image.height; y += batch) {
    const count = Math.min(image.height - y, batch)
    const data = new Uint8Array(count * bytes)
    for (let i = 0; i < count; i++) {
      image.drawRow(y + i, data.subarray(i * bytes + 1, (i + 1) * bytes))
    }
    yield data
  }
}

let lookup: Uint32Array | undefined

function crc32(bytes: Uint8Array) {
  if (!lookup) {
    lookup = new Uint32Array(256)
    for (let i = 0; i < 256; i++) {
      let v = i
      for (let j = 0; j < 8; j++) v = (v >>> 1) ^ (v & 1 ? 0xedb88320 : 0)
      lookup[i] = v
    }
  }
  let crc = -1
  for (let i = 0; i < bytes.length; i++) crc = (crc >>> 8) ^ lookup[(crc ^ bytes[i]) & 255]
  return ~crc
}

/** Seal an in-place chunk with its length, four-byte type and CRC. */
function seal<T extends Uint8Array>(tag: string, out: T) {
  const view = new DataView(out.buffer, out.byteOffset, out.length)
  view.setUint32(0, out.length - 12)
  for (let i = 0; i < 4; i++) out[4 + i] = tag.charCodeAt(i)
  view.setUint32(out.length - 4, crc32(out.subarray(4, -4)))
  return out
}

export function chunk(tag: string, data?: Uint8Array) {
  const out = new Uint8Array(12 + (data?.length ?? 0))
  if (data) out.set(data, 8)
  return seal(tag, out)
}

export function header({ width, height, type, palette, transparent }: Raster) {
  const fields = new Uint8Array(13)
  const view = new DataView(fields.buffer)
  view.setUint32(0, width)
  view.setUint32(4, height)
  fields[8] = type === 0 || type === 3 ? 1 : 8
  fields[9] = type
  const parts = [Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10), chunk('IHDR', fields)]
  if (palette) parts.push(chunk('PLTE', palette))
  if (transparent) parts.push(chunk('tRNS', Uint8Array.of(0)))
  return parts
}

/** Reserve the exact final size so even stored RGBA needs no second full-size buffer. */
export function pack(image: Raster, compressedSize: number, writeIDAT: (out: Uint8Array) => void) {
  const parts = header(image)
  const pos = parts.reduce((total, part) => total + part.length, 0)
  const out = new Uint8Array(pos + 12 + compressedSize + 12)
  let offset = 0
  for (const part of parts) {
    out.set(part, offset)
    offset += part.length
  }
  writeIDAT(out.subarray(pos + 8, -16))
  seal('IDAT', out.subarray(pos, -12))
  seal('IEND', out.subarray(-12))
  return out
}

/** One RFC 1950 zlib stream containing any number of RFC 1951 stored blocks. */
export function* storedBlocks(image: Raster, target?: Uint8Array) {
  const batches = scanlines(image)
  let batch = new Uint8Array(0), i = 0
  let a = 1, b = 0, offset = 0
  let remaining = stride(image) * image.height
  while (remaining > 0) {
    const length = Math.min(maxBlock, remaining)
    const final = remaining === length
    const size = (offset ? 0 : 2) + 5 + length + (final ? 4 : 0)
    // For toPNG, emit directly into the final IDAT. Streaming allocates one block.
    const out = target ? target.subarray(offset, offset + size) : new Uint8Array(size)
    const view = new DataView(out.buffer, out.byteOffset, out.length)
    let pos = 0
    if (!offset) {
      out.set([0x78, 0x01])
      pos = 2
    }
    out[pos++] = final ? 1 : 0
    view.setUint16(pos, length, true)
    view.setUint16(pos + 2, ~length, true)
    pos += 4
    const end = pos + length
    while (pos < end) {
      if (i === batch.length) {
        batch = batches.next().value!
        i = 0
      }
      const stop = Math.min(batch.length, i + end - pos)
      for (; i < stop; i++) {
        out[pos++] = batch[i]
        a += batch[i]
        b += a
      }
    }
    a %= 65521
    b %= 65521
    if (final) view.setUint32(pos, (b << 16) | a)
    remaining -= length
    offset += size
    yield out
  }
}

export function store(image: Raster) {
  const total = stride(image) * image.height
  const size = 2 + total + 5 * Math.ceil(total / maxBlock) + 4
  return pack(image, size, out => {
    for (const _ of storedBlocks(image, out)) { /* already written in place */ }
  })
}

/** Synchronous encoder for embedding validated RGBA pixels in standalone SVG. */
export function encodeLogoPNG({ width, height, data }: LogoPixels): Uint8Array {
  return store({
    width, height, type: 6,
    drawRow(y, row) {
      row.set(data.subarray(y * row.length, (y + 1) * row.length))
    },
  })
}
