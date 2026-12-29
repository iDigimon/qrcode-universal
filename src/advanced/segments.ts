import { tooLong } from '../core/engine.js'
import { qrcodegen } from '../core/vendor/qrcodegen.js'
import { kanjiTable, makeKanji } from './kanji.js'

const { QrSegment } = qrcodegen
// Numeric costs cycle through 4,3,3 bits and alphanumeric through 6,5 bits.
// Remember the residue of the current run so extensions have exact integer costs.
const modes = ['numeric', 'numeric', 'numeric', 'alphanumeric', 'alphanumeric', 'byte', 'kanji'] as const
const lane = modes.length
const states = 2 * lane // Without and with a UTF-8 ECI already charged.
type Run = { mode: typeof modes[number]; text: string }

/** Shortest path through a fixed number of states per Unicode scalar. */
function split(chars: string[], version: number): Run[] {
  const { NUMERIC, ALPHANUMERIC, BYTE, KANJI } = QrSegment.Mode
  const numericHeader = 4 + NUMERIC.numCharCountBits(version)
  const alphaHeader = 4 + ALPHANUMERIC.numCharCountBits(version)
  const byteHeader = 4 + BYTE.numCharCountBits(version)
  const kanjiHeader = 4 + KANJI.numCharCountBits(version)
  const kanji = chars.some(c => c.length === 1 && c.charCodeAt(0) >= 128) ? kanjiTable() : undefined
  const trace = new Uint8Array(chars.length * states)
  let costs = new Float64Array(states).fill(Infinity)
  let next = new Float64Array(states)
  costs[0] = 0 // Empty prefix. The first scalar always opens a segment.

  for (let i = 0; i < chars.length; i++) {
    const c = chars[i], cp = c.codePointAt(0)!
    const digit = cp >= 48 && cp <= 57
    const alpha = QrSegment.isAlphanumeric(c)
    const byteBits = cp < 0x80 ? 8 : cp < 0x800 ? 16 : cp < 0x10000 ? 24 : 32
    next.fill(Infinity)
    function extend(from: number, to: number, delta: number) {
      const total = costs[from] + delta
      if (total < next[to]) {
        next[to] = total
        trace[i * states + to] = from
      }
    }
    for (let prev = 0; prev < states; prev++) {
      if (costs[prev] === Infinity) continue
      const base = prev >= lane ? lane : 0
      const phase = i === 0 ? -1 : prev % lane
      if (digit) {
        if (phase === 0 || phase === 1) extend(prev, base + phase + 1, 3)
        else extend(prev, base, 4 + (phase === 2 ? 0 : numericHeader))
      }
      if (alpha) {
        if (phase === 3) extend(prev, base + 4, 5)
        else extend(prev, base + 3, 6 + (phase === 4 ? 0 : alphaHeader))
      }
      if (kanji?.[cp]) extend(prev, base + 6, 13 + (phase === 6 ? 0 : kanjiHeader))
      // A non-ASCII byte segment needs ECI 26 exactly once. When extending an
      // ASCII prefix, charge it here and emit it before the complete byte run.
      const addEci = base === 0 && cp >= 128
      extend(prev, (addEci ? lane : base) + 5,
        byteBits + (phase === 5 ? 0 : byteHeader) + (addEci ? 12 : 0))
    }
    const swap = costs
    costs = next
    next = swap
  }

  const bits = Math.min(...costs)
  if (bits > 23648) tooLong() // Maximum V40-L data budget, before allocating bit arrays.
  let state = costs.indexOf(bits)
  const runs: Run[] = []
  let end = chars.length
  for (let i = end - 1; i >= 0; i--) {
    const mode = modes[state % lane]
    state = trace[i * states + state]
    if (i === 0 || modes[state % lane] !== mode) {
      runs.push({ mode, text: chars.slice(i, end).join('') })
      end = i
    }
  }
  return runs.reverse()
}

export function optimize(chars: string[], version: number) {
  const runs = split(chars, version)
  const segments: qrcodegen.QrSegment[] = []
  let utf8 = false
  for (const { mode, text } of runs) {
    if (mode === 'numeric') segments.push(QrSegment.makeNumeric(text))
    else if (mode === 'alphanumeric') segments.push(QrSegment.makeAlphanumeric(text))
    else if (mode === 'kanji') segments.push(makeKanji(text))
    else {
      const bytes = new TextEncoder().encode(text)
      if (!utf8 && bytes.length > text.length) {
        segments.push(QrSegment.makeEci(26))
        utf8 = true
      }
      segments.push(QrSegment.makeBytes(Array.from(bytes)))
    }
  }
  return { segments, mode: runs.length === 1 ? runs[0].mode : 'mixed' } as const
}
