import type { Color } from '../types.js'
import type { Layout } from './layout.js'

export function rgb(color: Color): number[] {
  const value = parseInt(color.slice(1), 16)
  return [value >>> 16, (value >>> 8) & 255, value & 255]
}

/** Paint into one physical scanline, possibly a cropped Canvas ImageData row. */
export function logoPainter({ logo, origin, scale }: Layout) {
  if (!logo) return () => {}
  const { src, plate } = logo
  const paper = plate && rgb(plate.fill)
  const boxW = logo.width * scale, boxH = logo.height * scale
  const centerX = origin + logo.x * scale + boxW / 2
  const centerY = origin + logo.y * scale + boxH / 2
  const radius = logo.borderRadius * scale

  // Center the uncropped source in the box. Sample at pixel centers.
  const zoom = Math.min(boxW / src.width, boxH / src.height)
  const left = centerX - src.width * zoom / 2
  const top = centerY - src.height * zoom / 2
  const right = Math.ceil(left + src.width * zoom - 0.5)
  const first = Math.ceil(left - 0.5)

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

    const sy = Math.floor((y + 0.5 - top) / zoom)
    if (sy < 0 || sy >= src.height) return
    const dy = Math.max(0, Math.abs(y + 0.5 - centerY) - boxH / 2 + radius)
    const end = Math.min(endX, right)
    for (let x = Math.max(offsetX, first); x < end; x++) {
      const dx = Math.max(0, Math.abs(x + 0.5 - centerX) - boxW / 2 + radius)
      if (dx * dx + dy * dy > radius * radius) continue
      const sx = Math.min(src.width - 1, Math.floor((x + 0.5 - left) / zoom))
      const s = 4 * (sy * src.width + sx)
      const d = (x - offsetX) * channels
      const alpha = src.data[s + 3]
      if (!alpha) continue
      // Source-over, both input and output store non-premultiplied channels.
      const remaining = (255 - alpha) * (channels === 4 ? row[d + 3] / 255 : 1)
      const total = alpha + remaining
      for (let c = 0; c < 3; c++) {
        row[d + c] = Math.round((src.data[s + c] * alpha + row[d + c] * remaining) / total)
      }
      if (channels === 4) row[d + 3] = Math.round(total)
    }
  }
}
