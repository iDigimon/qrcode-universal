import { isFunctionModule } from '../core/reserved.js'
import {
  QRError, type Color, type Gradient, type LogoOptions, type LogoPixels, type LogoPlacementOptions,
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

function checkMatrix(qr: QRMatrix): void {
  if (!qr || typeof qr.get !== 'function' || !Number.isInteger(qr.version) ||
      qr.version < 1 || qr.version > 40 || qr.size !== 17 + qr.version * 4) {
    throw new QRError('INVALID_INPUT', 'Expected a QR matrix returned by encode().')
  }
}

/** Check the box and backing plate before fetching or decoding an image. */
export function checkLogoPlacement(qr: QRMatrix, options: LogoPlacementOptions = {}): void {
  checkMatrix(qr)
  placement(qr, options)
}

// Subtracting equal decimal fractions can land one column or row too early
// (8.12 - 1.12). Match the input fractions exactly so a real overlap still fails.
function firstModule(position: number, padding: number) {
  const edge = position - padding
  if (edge > 0 && !Number.isInteger(edge) && !Number.isInteger(padding)) {
    const fraction = String(padding).split('.')[1]
    if (fraction && String(position).split('.')[1] === fraction) {
      return Math.floor(position) - Math.floor(padding)
    }
  }
  return Math.floor(edge)
}

function placement(qr: QRMatrix, settings: LogoPlacementOptions) {
  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) {
    throw new QRError('INVALID_OPTION', 'Invalid logo.')
  }
  const { padding = 1, excavate = true, borderRadius = 0, x: offsetX, y: offsetY,
    width: requestedWidth, height: requestedHeight } = settings
  if (!Number.isFinite(padding) || padding < 0 || typeof excavate !== 'boolean') {
    throw new QRError('INVALID_OPTION', 'Invalid logo padding or backing plate option.')
  }
  const n = qr.size
  // Version 1 leaves only three clear modules at the center, including padding.
  const centered = offsetX === undefined && offsetY === undefined
  const defaultSide = qr.version === 1 && centered && excavate && padding > 0
    ? 1 : 2 * Math.ceil(n / 20) - 1
  if (![requestedWidth, requestedHeight].every(v => v === undefined || (Number.isSafeInteger(v) && v > 0)) ||
      ![offsetX, offsetY].every(v => v === undefined || Number.isFinite(v))) {
    throw new QRError('INVALID_OPTION', 'Invalid logo position or dimensions.')
  }
  const width = requestedWidth ?? requestedHeight ?? defaultSide
  const height = requestedHeight ?? width
  if (!Number.isFinite(borderRadius) || borderRadius < 0 || borderRadius > Math.min(width, height) / 2) {
    throw new QRError('INVALID_OPTION', 'Invalid logo radius.')
  }

  // Include the complete plate, even if the underlying modules happen to be white.
  const x = offsetX ?? (n - width) / 2, y = offsetY ?? (n - height) / 2
  const p = excavate ? padding : 0
  const left = firstModule(x, p), top = firstModule(y, p)
  const right = Math.ceil(x + p) + width, bottom = Math.ceil(y + p) + height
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
  const plate = excavate ? { x: left, y: top, width: right - left, height: bottom - top } : undefined
  return { x, y, width, height, borderRadius, plate }
}

function placeLogo<S extends LogoPixels | string>(qr: QRMatrix, settings: LogoOptions<S>,
  light: Layout['light'], allowURL: boolean): Layout<S>['logo'] {
  if (!settings) throw new QRError('INVALID_OPTION', 'Invalid logo.')
  const { src, crossOrigin } = settings
  checkCrossOrigin(crossOrigin)
  if (typeof src === 'string') {
    if (!allowURL) throw new QRError('INVALID_OPTION', 'Load the logo before drawing it.')
    checkImageURL(src)
  } else checkPixels(src)
  const { plate, ...box } = placement(qr, settings)
  return { ...box, src, crossOrigin, plate: plate && { ...plate, fill: light === 'transparent' ? '#ffffff' : light } }
}

export function layout<S extends LogoPixels | string = LogoPixels>(
  qr: QRMatrix, options: RenderOptions<S> = {}, pixelRatio = 1, allowURL = false,
): Layout<S> {
  checkMatrix(qr)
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
