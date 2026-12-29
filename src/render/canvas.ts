import { logoPainter } from '../internal/bitmap.js'
import { layout, type Layout } from '../internal/layout.js'
import { forEachDarkRun } from '../internal/runs.js'
import { QRError, type CanvasOptions, type CanvasSurface, type QRMatrix, type RectPath } from '../types.js'

export type { CanvasOptions, CanvasSurface, RectPath } from '../types.js'

// Keep public declarations structural. Canvas implementations need not be DOM objects.
type Context = NonNullable<ReturnType<CanvasSurface['getContext']>> & {
  createLinearGradient?: CanvasRenderingContext2D['createLinearGradient']
  createRadialGradient?: CanvasRenderingContext2D['createRadialGradient']
  getImageData?: CanvasRenderingContext2D['getImageData']
  putImageData?: CanvasRenderingContext2D['putImageData']
  fill?: (path: RectPath) => void
}
type Factory = () => RectPath

const paths = new WeakMap<CanvasSurface, {
  ctx: Context; qr: QRMatrix; factory: Factory; size: number
  scale: number; origin: number; path: RectPath
}>()

function unavailable(): never {
  throw new QRError('CANVAS_UNAVAILABLE', 'The canvas does not support the requested 2D operation.')
}

function nativePath(): RectPath { return new Path2D() }

function fill(ctx: Context, path: RectPath): boolean {
  try {
    ctx.fill!(path)
    return true
  } catch (error) {
    // Some native Canvas bindings report an incompatible Path2D as InvalidArg.
    if (error instanceof Error && 'code' in error && error.code === 'InvalidArg') return false
    throw error
  }
}

function fillPath(canvas: CanvasSurface, ctx: Context, qr: QRMatrix, box: Layout, factory: Factory) {
  const { origin, scale, size } = box
  const hit = paths.get(canvas)
  if (hit && hit.ctx === ctx && hit.qr === qr && hit.factory === factory && hit.size === size &&
      hit.origin === origin && hit.scale === scale) {
    return fill(ctx, hit.path)
  }
  const path = factory()
  forEachDarkRun(qr, (x, y, len) => path.rect(origin + x*scale, origin + y*scale, len*scale, scale))
  if (!fill(ctx, path)) return false
  paths.set(canvas, { qr, ctx, origin, scale, size, path, factory })
  return true
}

function background(canvas: CanvasSurface, ctx: Context, qr: QRMatrix, box: Layout) {
  const { size, light, dark, gradient, origin } = box
  canvas.width = size
  canvas.height = size
  if (light !== 'transparent') {
    ctx.fillStyle = light
    ctx.fillRect(0, 0, size, size)
  }
  if (!gradient) {
    ctx.fillStyle = dark
    return
  }
  const length = box.scale * qr.size
  const center = origin + length / 2
  const g = gradient.type === 'linear'
    ? ctx.createLinearGradient?.(origin, origin, origin + length, origin + length)
    : ctx.createRadialGradient?.(center, center, 0, center, center, length / 2)
  if (!g || typeof g.addColorStop !== 'function') unavailable()
  g.addColorStop(0, gradient.startColor)
  g.addColorStop(1, gradient.endColor)
  ctx.fillStyle = g
}

function paintLogo(ctx: Context, box: Layout) {
  const { logo, origin, scale } = box
  if (!logo) return
  if (!ctx.getImageData || !ctx.putImageData) unavailable()
  const { x, y, width, height } = logo.plate ?? logo
  const left = origin + Math.floor(x * scale), top = origin + Math.floor(y * scale)
  const w = origin + Math.ceil((x + width) * scale) - left
  const h = origin + Math.ceil((y + height) * scale) - top
  const region = ctx.getImageData(left, top, w, h)
  const paint = logoPainter(box)
  for (let i = 0; i < h; i++) {
    paint(region.data.subarray(i * w * 4, (i + 1) * w * 4), top + i, 4, left)
  }
  ctx.putImageData(region, left, top)
}

/** Replaces the backing buffer. The host owns CSS sizing. */
export function drawCanvas(canvas: CanvasSurface, qr: QRMatrix, options: CanvasOptions = {}): void {
  const box = layout(qr, options, options?.pixelRatio)
  const { path2D = 'auto' } = options
  if (typeof path2D !== 'function' && path2D !== 'auto' && path2D !== 'off') {
    throw new QRError('INVALID_OPTION', 'Expected auto, off, or a path factory.')
  }
  if (!canvas || typeof canvas.getContext !== 'function') unavailable()
  let ctx: Context | null
  try {
    ctx = canvas.getContext('2d')
  } catch {
    // Includes HTMLCanvasElement transferred to an OffscreenCanvas.
    unavailable()
  }
  if (!ctx || typeof ctx.fillRect !== 'function') unavailable()
  const factory = typeof path2D === 'function' ? path2D
    : path2D === 'auto' && typeof Path2D === 'function' ? nativePath : undefined
  background(canvas, ctx, qr, box)
  let filled = false
  if (factory && typeof ctx.fill === 'function') {
    try {
      filled = fillPath(canvas, ctx, qr, box, factory)
    } catch (error) {
      // Incompatible path constructors (e.g. a different canvas backend).
      if (!(error instanceof TypeError || (error instanceof Error && error.name === 'NotSupportedError'))) {
        throw error
      }
    }
    if (!filled) {
      paths.delete(canvas)
      background(canvas, ctx, qr, box)
    }
  }
  if (!filled) {
    const { scale, origin } = box
    forEachDarkRun(qr, (x, y, len) => ctx.fillRect(origin + x*scale, origin + y*scale, len*scale, scale))
  }
  paintLogo(ctx, box)
}
