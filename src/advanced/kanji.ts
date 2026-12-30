import { qrcodegen } from '../core/vendor/qrcodegen.js'
import { QRError } from '../types.js'

// Keep the original Shift_JIS pair for the optimizer's compatibility check.
// Zero is unassigned. The ideographic space maps to 0x8140 (QR value zero).
let table: Uint16Array | undefined

// Shift_JIS decoders disagree on these seven symbols. The 0x87 extension
// row is also missing from some readers. Reserve both for explicit Kanji.
const ambiguous = [0x815f, 0x8160, 0x8161, 0x817c, 0x8191, 0x8192, 0x81ca]

export function canAutoKanji(sjis: number | undefined): boolean {
  return !!sjis && (sjis >> 8) !== 0x87 && !ambiguous.includes(sjis)
}

/** Invert the platform's Shift_JIS mapping once, only on demand. */
export function kanjiTable(): Uint16Array | undefined {
  if (table) return table
  if (typeof TextDecoder !== 'function') return undefined
  let decoder: TextDecoder
  try {
    decoder = new TextDecoder('shift_jis')
  } catch (error) {
    if (error instanceof RangeError) return undefined
    throw error
  }
  const pair = Uint8Array.of(0x8a, 0xbf)
  if (decoder.decode(pair) !== '漢') return undefined
  const values = new Uint16Array(0x10000)
  // Only the two double-byte ranges defined for QR Kanji. Skip invalid trails
  // and unassigned pairs rather than encoding the decoder's replacement glyph.
  for (const [first, last] of [[0x8140, 0x9ffc], [0xe040, 0xebbf]]) {
    for (let sjis = first; sjis <= last; sjis++) {
      const trail = sjis & 0xff
      if (trail < 0x40 || trail === 0x7f || trail > 0xfc) continue
      pair[0] = sjis >> 8
      pair[1] = trail
      const text = decoder.decode(pair)
      if (text.length !== 1 || text === '\uFFFD') continue
      const cp = text.charCodeAt(0)
      if (!values[cp]) values[cp] = sjis
    }
  }
  table = values
  return table
}

export function makeKanji(text: string): qrcodegen.QrSegment {
  const values = kanjiTable()
  if (!values) throw new QRError('INVALID_OPTION', 'Kanji mode requires Shift_JIS support in TextDecoder')
  const bits: number[] = []
  for (let i = 0; i < text.length; i++) {
    const sjis = values[text.charCodeAt(i)]
    if (!sjis) throw new QRError('INVALID_INPUT', 'Character outside the QR Kanji repertoire')
    const delta = sjis - (sjis <= 0x9ffc ? 0x8140 : 0xc140)
    const code = (delta >> 8) * 0xc0 + (delta & 0xff)
    for (let bit = 12; bit >= 0; bit--) bits.push((code >> bit) & 1)
  }
  return new qrcodegen.QrSegment(qrcodegen.QrSegment.Mode.KANJI, text.length, bits)
}
