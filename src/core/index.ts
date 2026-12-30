import { byteViewKind, byteViewLength } from '../internal/bytes.js'
import { QRError } from '../types.js'
import type { EncodeOptions, Input, Mode, QRMatrix } from '../types.js'
import { qrcodegen } from './vendor/qrcodegen.js'
import { encodeSegments, settings, tooLong, validateText } from './engine.js'

export { QRError }
export type { Ecl, EncodeOptions, Input, Mask, Mode, QRErrorCode, QRMatrix } from '../types.js'

const { QrSegment } = qrcodegen

function makeSegments(value: Input, mode: Mode | 'auto'): {
  mode: Mode
  segments: qrcodegen.QrSegment[]
} {
  if (typeof value !== 'string') {
    // Accept Buffer and Uint8Array views from other realms, excluding clamped arrays.
    const length = byteViewKind(value) === 'Uint8Array' ? byteViewLength(value) : 0
    if (!length) {
      throw new QRError('INVALID_INPUT', 'Expected a non-empty string or Uint8Array')
    }
    if (mode !== 'auto' && mode !== 'byte') {
      throw new QRError('INVALID_OPTION', 'Binary input requires byte mode')
    }
    if (length > 2953) tooLong()
    const bytes = Array.from(Uint8Array.prototype.values.call(value))
    return { mode: 'byte', segments: [QrSegment.makeBytes(bytes)] }
  }

  validateText(value)
  if (mode === 'auto') {
    mode = QrSegment.isNumeric(value) ? 'numeric'
      : QrSegment.isAlphanumeric(value) ? 'alphanumeric' : 'byte'
  }
  if (mode === 'numeric' && QrSegment.isNumeric(value)) {
    return { mode, segments: [QrSegment.makeNumeric(value)] }
  }
  if (mode === 'alphanumeric' && QrSegment.isAlphanumeric(value)) {
    if (value.length > 4296) tooLong()
    return { mode, segments: [QrSegment.makeAlphanumeric(value)] }
  }
  if (mode !== 'byte') {
    throw new QRError('INVALID_OPTION', 'Invalid mode or text outside the selected character set')
  }

  const bytes = new TextEncoder().encode(value)
  if (bytes.length > 2953) tooLong()
  const data = QrSegment.makeBytes(Array.from(bytes))
  // Any non-ASCII scalar uses more UTF-8 bytes than UTF-16 code units.
  return { mode, segments: bytes.length === value.length ? [data] : [QrSegment.makeEci(26), data] }
}

/** Encode one Model 2 symbol. The returned matrix excludes the quiet zone. */
export function encode(value: Input, options: EncodeOptions = {}): QRMatrix {
  const config = settings(options)
  const { mode = 'auto' } = options
  const data = makeSegments(value, mode)
  return encodeSegments(data.segments, data.mode, config)
}
