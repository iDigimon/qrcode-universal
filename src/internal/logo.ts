import { QRError, type LogoPixels } from '../types.js'
import { byteViewKind, byteViewLength } from './bytes.js'

export function checkDimensions(width: number, height: number): void {
  if (![width, height].every(n => Number.isInteger(n) && n > 0 && n <= 4096)) {
    throw new QRError('INVALID_OPTION', 'Logo dimensions must be integers between 1 and 4096.')
  }
}

export function checkPixels(src: LogoPixels): void {
  if (!src || typeof src !== 'object') {
    throw new QRError('INVALID_OPTION', 'Provide decoded RGBA pixels for this renderer.')
  }
  checkDimensions(src.width, src.height)
  if (!byteViewKind(src.data) || byteViewLength(src.data) !== 4 * src.width * src.height) {
    throw new QRError('INVALID_OPTION', 'Expected one RGBA byte tuple per logo pixel.')
  }
}

export function checkImageURL(src: string): void {
  // The relative URL base is deliberately independent of document and window.
  const base = 'https://relative.invalid/'
  if (typeof src === 'string' && src && src.trim() === src &&
      !/[\x00-\x1f\x7f\\<>"']/.test(src) && !src.startsWith('//')) {
    try {
      const url = new URL(src, base)
      const absolute = /^https:\/\/[^/]/i.test(src)
      const relative = !/^[a-z][a-z\d+.\-]*:/i.test(src) && url.origin === new URL(base).origin
      if (!url.username && !url.password && (absolute || relative)) return
    } catch { /* normalize malformed inputs to QRError */ }
  }
  throw new QRError('INVALID_OPTION', 'Use a relative path or an HTTPS image URL.')
}

export function checkCrossOrigin(mode: unknown): void {
  if (mode !== undefined && mode !== 'anonymous' && mode !== 'use-credentials') {
    throw new QRError('INVALID_OPTION', 'Unsupported crossOrigin value.')
  }
}
