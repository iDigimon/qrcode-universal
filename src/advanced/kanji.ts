import { qrcodegen } from '../core/vendor/qrcodegen.js'
import { QRError } from '../types.js'

// Zero denotes an unmapped character. Store the 13-bit value plus one, because
// the ideographic space U+3000 is a valid QR Kanji value of zero.
let table: Uint16Array | undefined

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
  for (const [first, last, offset] of [[0x8140, 0x9ffc, 0x8140], [0xe040, 0xebbf, 0xc140]]) {
    for (let sjis = first; sjis <= last; sjis++) {
      const trail = sjis & 0xff
      if (trail < 0x40 || trail === 0x7f || trail > 0xfc) continue
      pair[0] = sjis >> 8
      pair[1] = trail
      const text = decoder.decode(pair)
      if (text.length !== 1 || text === '\uFFFD') continue
      const cp = text.charCodeAt(0)
      const delta = sjis - offset
      if (!values[cp]) values[cp] = (delta >> 8) * 0xc0 + (delta & 0xff) + 1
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
    const entry = values[text.charCodeAt(i)]
    if (!entry) throw new QRError('INVALID_INPUT', 'Character outside the QR Kanji repertoire')
    for (let bit = 12; bit >= 0; bit--) bits.push(((entry - 1) >> bit) & 1)
  }
  return new qrcodegen.QrSegment(qrcodegen.QrSegment.Mode.KANJI, text.length, bits)
}
