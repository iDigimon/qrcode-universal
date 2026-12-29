import { isFunctionModule } from '../core/reserved.js'
import {
  QRError, type Color, type Gradient, type LogoOptions, type LogoPixels,
  type QRMatrix, type RenderOptions,
} from '../types.js'
import { checkCrossOrigin, checkImageURL, checkPixels } from './logo.js'

interface Box { x: number; y: number; width: number; height: number }

export interface Layout<Source = LogoPixels> {
  size: number
  origin: number
  scale: number
  dark: Color
  light: Color | 'transparent'
  gradient?: Gradient
  logo?: Box & {
    src: Source
    borderRadius: number
    crossOrigin?: LogoOptions['crossOrigin']
    plate?: Box & { fill: Color }
  }
}

function color(value: Color): Color {
  if (typeof value !== 'string' || !/^#[0-9a-f]{6}$/i.test(value)) {
    throw new QRError('INVALID_OPTION', 'Expected a six-digit RGB color.')
  }
  return value.toLowerCase() as Color
}

function placeLogo<S extends LogoPixels | string>(qr: QRMatrix, settings: LogoOptions<S>,
  light: Layout['light'], allowURL: boolean): Layout<S>['logo'] {
  if (!settings || typeof settings !== 'object') throw new QRError('INVALID_OPTION', 'Invalid logo.')
  const { src, crossOrigin, padding = 1, excavate = true, borderRadius = 0 } = settings
  checkCrossOrigin(crossOrigin)
  if (typeof src === 'string') {
    if (!allowURL) throw new QRError('INVALID_OPTION', 'Load the logo before drawing it.')
    checkImageURL(src)
  } else checkPixels(src)

  const n = qr.size
  const defaultSide = 2 * Math.ceil(n / 20) - 1
  const { width = settings.height === undefined ? defaultSide : settings.height, height = width,
    x = (n - width) / 2, y = (n - height) / 2 } = settings
  if (![width, height].every(v => Number.isSafeInteger(v) && v > 0) ||
      ![x, y, borderRadius, padding].every(Number.isFinite) ||
      borderRadius < 0 || borderRadius > Math.min(width, height) / 2 ||
      padding < 0 || typeof excavate !== 'boolean') {
    throw new QRError('INVALID_OPTION', 'Invalid logo position, dimensions, padding or radius.')
  }

  // Include the complete plate, even if the underlying modules happen to be white.
  const p = excavate ? padding : 0
  const left = Math.floor(x - p), top = Math.floor(y - p)
  const right = Math.ceil(x + width + p), bottom = Math.ceil(y + height + p)
  if (left < 0 || top < 0 || right > n || bottom > n) {
    throw new QRError('LOGO_OVERLAP', 'The logo and its padding must stay within the symbol.')
  }
  for (let row = top; row < bottom; row++) {
    for (let col = left; col < right; col++) {
      if (isFunctionModule(qr.version, col, row)) {
        throw new QRError('LOGO_OVERLAP', 'Move or shrink the logo to avoid a QR function pattern.')
      }
    }
  }
  return {
    src, x, y, width, height, borderRadius, crossOrigin,
    plate: excavate ? { x: left, y: top, width: right - left, height: bottom - top,
      fill: light === 'transparent' ? '#ffffff' : light } : undefined,
  }
}

export function layout<S extends LogoPixels | string = LogoPixels>(
  qr: QRMatrix, options: RenderOptions<S> = {}, pixelRatio = 1, allowURL = false,
): Layout<S> {
  if (!qr || typeof qr.get !== 'function' || !Number.isInteger(qr.version) ||
      qr.version < 1 || qr.version > 40 || qr.size !== 17 + qr.version * 4) {
    throw new QRError('INVALID_INPUT', 'Expected a QR matrix returned by encode().')
  }
  if (!options || typeof options !== 'object' || Array.isArray(options)) {
    throw new QRError('INVALID_OPTION', 'Invalid render options.')
  }
  const { size: requested = 256, margin = 4, dark = '#000000', light = '#ffffff', gradient, logo } = options
  if (!Number.isFinite(pixelRatio) || pixelRatio <= 0 || !Number.isSafeInteger(margin) || margin < 4) {
    throw new QRError('INVALID_OPTION', 'Use a positive pixel ratio and a margin of at least four modules.')
  }
  if (!Number.isInteger(requested) || requested < 1 || requested > 4096) {
    throw new QRError('INVALID_SIZE', 'Size must be an integer between 1 and 4096.')
  }
  const size = Math.round(requested * pixelRatio)
  const scale = Math.floor(size / (qr.size + margin * 2))
  if (scale < 1 || size > 4096) {
    throw new QRError('INVALID_SIZE', 'The output must fit the QR and quiet zone within 4096 pixels.')
  }
  const result: Layout<S> = {
    size, scale, origin: Math.floor((size - qr.size * scale) / 2),
    dark: color(dark), light: light === 'transparent' ? light : color(light),
  }
  if (gradient !== undefined) {
    if (!gradient || (gradient.type !== 'linear' && gradient.type !== 'radial')) {
      throw new QRError('INVALID_OPTION', 'Expected a linear or radial gradient.')
    }
    result.gradient = { type: gradient.type, startColor: color(gradient.startColor),
      endColor: color(gradient.endColor) }
  }
  const foreground = result.gradient
    ? [result.gradient.startColor, result.gradient.endColor] : [result.dark]
  if (result.light !== 'transparent' && foreground.includes(result.light)) {
    throw new QRError('INVALID_OPTION', 'Foreground and background must differ.')
  }
  if (logo !== undefined) result.logo = placeLogo(qr, logo, result.light, allowURL)
  return result
}
