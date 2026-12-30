import type { Color } from '../types.js'
import type { Layout } from './layout.js'

export function rgb(color: Color): number[] {
  const value = parseInt(color.slice(1), 16)
  return [value >>> 16, (value >>> 8) & 255, value & 255]
}

/** Paint into one physical scanline, possibly a cropped Canvas ImageData row. */
export function logoPainter({ logo, origin, scale }: Layout, snapshot = false) {
  if (!logo) return () => {}
  const { src, plate } = logo
  const paper = plate && rgb(plate.fill)
  const boxW = logo.width * scale, boxH = logo.height * scale
  const centerX = origin + logo.x * scale + boxW / 2
  const centerY = origin + logo.y * scale + boxH / 2
  const radius = logo.borderRadius * scale

  // Apply the same half-open pixel-center bounds on both axes. Floating-point
  // division by the zoom can round an exclusive edge into the last source row.
  const { width, height, data: source } = src
  const spanX = Math.min(boxW, boxH * width / height)
  const spanY = Math.min(boxH, boxW * height / width)
  const left = centerX - spanX / 2, top = centerY - spanY / 2
  const firstX = Math.ceil(left - 0.5), firstY = Math.ceil(top - 0.5)
  const lastX = Math.ceil(centerX + spanX / 2 - 0.5), lastY = Math.ceil(centerY + spanY / 2 - 0.5)
  const column = (x: number) => Math.max(0, Math.min(width - 1, Math.floor((x + 0.5 - left) * width / spanX)))
  const line = (y: number) => Math.max(0, Math.min(height - 1, Math.floor((y + 0.5 - top) * height / spanY)))

  // A deferred PNG needs stable pixels. When shrinking, keep just the samples
  // used by the output, so a large source and a small logo need no full copy.
  const sampled = snapshot && spanX < width
  const stride = sampled ? lastX - firstX : width
  let data = source
  if (sampled) {
    data = new Uint8Array(4 * stride * (lastY - firstY))
    let i = 0
    for (let y = firstY; y < lastY; y++) {
      const offset = line(y) * width
      for (let x = firstX; x < lastX; x++) {
        const p = 4 * (offset + column(x))
        for (let c = 0; c < 4; c++) data[i++] = source[p + c]
      }
    }
  } else if (snapshot) data = new Uint8Array(data)

  return (row: Uint8Array | Uint8ClampedArray, y: number, channels: 3 | 4, offsetX = 0) => {
    const endX = offsetX + row.length / channels
    if (plate && paper && y >= origin + plate.y * scale && y < origin + (plate.y + plate.height) * scale) {
      const begin = Math.max(offsetX, origin + plate.x * scale)
      const end = Math.min(endX, origin + (plate.x + plate.width) * scale)
      for (let x = begin; x < end; x++) {
        const i = (x - offsetX) * channels
        row.set(paper, i)
        if (channels === 4) row[i + 3] = 255
      }
    }

    if (y < firstY || y >= lastY) return
    const sy = sampled ? y - firstY : line(y)
    const dy = Math.max(0, Math.abs(y + 0.5 - centerY) - boxH / 2 + radius)
    const end = Math.min(endX, lastX)
    for (let x = Math.max(offsetX, firstX); x < end; x++) {
      const dx = Math.max(0, Math.abs(x + 0.5 - centerX) - boxW / 2 + radius)
      if (dx * dx + dy * dy > radius * radius) continue
      const sx = sampled ? x - firstX : column(x)
      const s = 4 * (sy * stride + sx)
      const d = (x - offsetX) * channels
      const alpha = data[s + 3]
      if (!alpha) continue
      // Source-over, both input and output store non-premultiplied channels.
      const remaining = (255 - alpha) * (channels === 4 ? row[d + 3] / 255 : 1)
      const total = alpha + remaining
      for (let c = 0; c < 3; c++) {
        row[d + c] = Math.round((data[s + c] * alpha + row[d + c] * remaining) / total)
      }
      if (channels === 4) row[d + 3] = Math.round(total)
    }
  }
}
