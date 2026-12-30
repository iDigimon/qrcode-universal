import { logoPainter, rgb } from '../internal/bitmap.js'
import type { Layout } from '../internal/layout.js'
import { forEachDarkRun } from '../internal/runs.js'
import type { QRMatrix } from '../types.js'
import type { Raster } from './encode.js'

export function raster(qr: QRMatrix, box: Layout, snapshotLogo: boolean): Raster {
  const { size, scale, origin, dark, light, gradient, logo } = box
  const transparent = light === 'transparent'
  const bg = transparent ? [0, 0, 0] : rgb(light)
  const fg = rgb(dark)

  // Store alternating physical start/end coordinates once per module row.
  const spans = Array.from({ length: qr.size }, (): number[] => [])
  forEachDarkRun(qr, (x, y, count) => {
    spans[y].push(origin + x * scale, origin + (x + count) * scale)
  })
  const empty: number[] = []
  const rowAt = (y: number) => Math.floor((y - origin) / scale)

  if (!gradient && !logo) {
    const gray = dark === '#000000' && light.toLowerCase() === '#ffffff'
    const packed = new Uint8Array(Math.ceil(size / 8))
    let last: number | undefined
    return {
      width: size, height: size, type: gray ? 0 : 3,
      palette: gray ? undefined : new Uint8Array([...bg, ...fg]),
      transparent,
      drawRow(y, row) {
        const index = rowAt(y)
        if (last !== index) {
          last = index
          // Light is 1 in grayscale and 0 in the palette. Pad low bits with zero.
          packed.fill(gray ? 255 : 0)
          if (size % 8) packed[packed.length - 1] &= 255 << (8 - size % 8)
          const runs = spans[index] ?? empty
          for (let i = 0; i < runs.length; i += 2) {
            for (let x = runs[i]; x < runs[i + 1]; x++) packed[x >> 3] ^= 128 >> (x & 7)
          }
        }
        row.set(packed)
      },
    }
  }

  const start = gradient ? rgb(gradient.startColor) : fg
  const end = gradient ? rgb(gradient.endColor) : fg
  const radial = gradient?.type === 'radial'
  const drawLogo = logoPainter(box, snapshotLogo)
  const channels = transparent ? 4 : 3
  const span = qr.size * scale
  const background = new Uint8Array(size * channels)
  if (!transparent) {
    for (let i = 0; i < background.length; i += 3) background.set(bg, i)
  }
  return {
    width: size, height: size, type: transparent ? 6 : 2,
    drawRow(y, row) {
      row.set(background)
      const runs = spans[rowAt(y)] ?? empty
      const v = (y + 0.5 - origin) / span
      for (let i = 0; i < runs.length; i += 2) {
        for (let x = runs[i]; x < runs[i + 1]; x++) {
          const u = (x + 0.5 - origin) / span
          const t = radial ? Math.min(1, 2 * Math.hypot(u - 0.5, v - 0.5)) : (u + v) / 2
          const p = channels * x
          for (let c = 0; c < 3; c++) row[p + c] = Math.round(start[c] + (end[c] - start[c]) * t)
          if (transparent) row[p + 3] = 255
        }
      }
      drawLogo(row, y, channels)
    },
  }
}
