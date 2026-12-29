import { QRError } from '../types.js'
import type { Ecl, EncodeOptions, Mask, QRMatrix } from '../types.js'
import { qrcodegen } from './vendor/qrcodegen.js'

const { QrCode } = qrcodegen
const levels = {
  L: QrCode.Ecc.LOW,
  M: QrCode.Ecc.MEDIUM,
  Q: QrCode.Ecc.QUARTILE,
  H: QrCode.Ecc.HIGH,
}

export function tooLong(): never {
  throw new QRError('DATA_TOO_LONG', 'Data exceeds QR capacity for the selected version and error correction level')
}

export function validateText(value: string): void {
  if (typeof value !== 'string') throw new QRError('INVALID_INPUT', 'Expected a text string')
  if (value.length > 7089) tooLong()
  // Unicode mode treats a valid surrogate pair as a single non-surrogate code point.
  if (!value.length || /[\uD800-\uDFFF]/u.test(value)) {
    throw new QRError('INVALID_INPUT', 'Expected a non-empty well-formed Unicode string')
  }
}

export function settings(options: Omit<EncodeOptions, 'mode'>) {
  if (!options || typeof options !== 'object' || Array.isArray(options)) {
    throw new QRError('INVALID_OPTION', 'Expected an options object')
  }
  const { version, mask = 'auto', ecl = 'M' } = options
  if (version !== undefined && (!Number.isInteger(version) || version < 1 || version > 40)) {
    throw new QRError('INVALID_OPTION', 'Version must be an integer from 1 to 40')
  }
  if (mask !== 'auto' && (!Number.isInteger(mask) || mask < 0 || mask > 7)) {
    throw new QRError('INVALID_OPTION', 'Mask must be auto or an integer from 0 to 7')
  }
  if (ecl !== 'L' && ecl !== 'M' && ecl !== 'Q' && ecl !== 'H') {
    throw new QRError('INVALID_OPTION', 'Error correction level must be L, M, Q or H')
  }

  return { version, mask, ecl }
}

function matrix(qr: qrcodegen.QrCode, ecl: Ecl, mode: QRMatrix['mode']): QRMatrix {
  const { version, size, mask } = qr
  return Object.freeze({
    version, size, mask: mask as Mask, ecl, mode,
    get(x: number, y: number) {
      if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= size || y >= size) {
        throw new RangeError('Module coordinates must be integers within the QR matrix')
      }
      return qr.getModule(x, y)
    },
  })
}

export function encodeSegments(
  segments: qrcodegen.QrSegment[], mode: QRMatrix['mode'],
  { version, mask, ecl }: ReturnType<typeof settings>, min = 1, max = 40,
): QRMatrix {
  try {
    const qr = QrCode.encodeSegments(
      segments, levels[ecl], version ?? min, version ?? max, mask === 'auto' ? -1 : mask,
      false, // Preserve the caller's error correction level, even if a higher one would fit.
    )
    return matrix(qr, ecl, mode)
  } catch (error) {
    if (error instanceof RangeError && error.message === 'Data too long') tooLong()
    throw error
  }
}
