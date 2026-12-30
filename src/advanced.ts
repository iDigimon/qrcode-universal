import { kanjiTable, makeKanji } from './advanced/kanji.js'
import { optimize } from './advanced/segments.js'
import { encodeSegments, settings, tooLong, validateText } from './core/engine.js'
import { QRError, type EncodeOptions, type QRMatrix } from './types.js'

export type AdvancedOptions = Omit<EncodeOptions, 'mode'>

export interface OptimizeOptions extends AdvancedOptions {
  /** Consider portable Kanji mappings when Shift_JIS is available. Defaults to true. */
  kanji?: boolean
}

function validate(value: string, options: AdvancedOptions) {
  const config = settings(options)
  if ('mode' in options) throw new QRError('INVALID_OPTION', 'Advanced encoders select their own mode')
  validateText(value)
  return config
}

/** Require one QR Kanji segment. ASCII and half-width katakana are not valid. */
export function encodeKanji(value: string, options: AdvancedOptions = {}): QRMatrix {
  const config = validate(value, options)
  if (value.length > 1817) tooLong()
  return encodeSegments([makeKanji(value)], 'kanji', config)
}

/** Minimize segment bits over numeric, alphanumeric, UTF-8 byte and available Kanji modes. */
export function encodeOptimized(value: string, options: OptimizeOptions = {}): QRMatrix {
  const config = validate(value, options)
  const { kanji = true } = options
  if (typeof kanji !== 'boolean') throw new QRError('INVALID_OPTION', 'Expected a boolean kanji option')
  const chars = Array.from(value)
  const table = kanji && chars.some(c => c.length === 1 && c.charCodeAt(0) >= 128)
    ? kanjiTable() : undefined
  // Segment header sizes are constant within each group. No group can fit enough
  // characters to overflow a length field for a valid symbol in that group.
  for (const [min, max] of [[1, 9], [10, 26], [27, 40]]) {
    if (config.version && (config.version < min || config.version > max)) continue
    const { segments, mode } = optimize(chars, min, table)
    try {
      return encodeSegments(segments, mode, config, min, max)
    } catch (error) {
      if (config.version || !(error instanceof QRError) || error.code !== 'DATA_TOO_LONG') throw error
    }
  }
  return tooLong()
}
