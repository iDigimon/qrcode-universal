import { strict as assert } from 'node:assert'
import test from 'node:test'
import zxing from '@zxing/library'
import { encode } from 'qrcode-universal/core'
import { isFunctionModule } from '../dist/esm/core/reserved.js'

const { QRCodeVersion, QRCodeEncoder, QRCodeDecoderErrorCorrectionLevel: Ecc, EncodeHintType } = zxing

test('logo protection matches the independent function map at every coordinate and version', () => {
  for (let v = 1; v <= 40; v++) {
    const spec = QRCodeVersion.getVersionForNumber(v)
    const n = spec.getDimensionForVersion()
    const reserved = spec.buildFunctionPattern()
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        assert.equal(isFunctionModule(v, x, y), reserved.get(x, y))
      }
    }
  }
})

test('with matching mode, ECI, version, level and mask, every module agrees with ZXing', () => {
  for (const [text, version, ecl] of [
    ['01234', 1, 'H'],
    ['HELLO WORLD', 6, 'Q'],
    ['二维码🚀', 7, 'M'],
    ['https://example.org/', 10, 'L'],
    ['00123', 27, 'H'],
    ['ABCDE', 32, 'M'],
    ['Hello', 40, 'Q'],
  ]) {
    const hints = new Map([[EncodeHintType.QR_VERSION, version]])
    if (text.includes('🚀')) hints.set(EncodeHintType.CHARACTER_SET, 'UTF-8')
    const reference = QRCodeEncoder.encode(text, Ecc[ecl], hints)
    const qr = encode(text, { version, ecl, mask: reference.getMaskPattern() })
    const expected = reference.getMatrix()
    assert.equal(qr.size, expected.getWidth())
    for (let y = 0; y < qr.size; y++) {
      for (let x = 0; x < qr.size; x++) {
        assert.equal(qr.get(x, y), expected.get(x, y) === 1)
      }
    }
  }
})

// Score the public matrix as full run lists rather than reusing the encoder's
// incremental history. The outside light border only contributes to rule N3.
function linePenalty(line) {
  const runs = [0]
  for (const dark of line) {
    if (dark === (runs.length % 2 === 0)) runs[runs.length - 1]++
    else runs.push(1)
  }
  let score = runs.reduce((sum, n) => sum + (n >= 5 ? n - 2 : 0), 0)
  if (runs.length % 2 === 0) runs.push(0)
  runs[0] += line.length
  runs[runs.length - 1] += line.length
  for (let i = 1; i + 5 < runs.length; i += 2) {
    const n = runs[i]
    if (runs[i + 1] !== n || runs[i + 2] !== 3 * n || runs[i + 3] !== n || runs[i + 4] !== n) continue
    const left = runs[i - 1], right = runs[i + 5]
    if (left >= 4 * n && right >= n) score += 40
    if (right >= 4 * n && left >= n) score += 40
  }
  return score
}

function penalty({ size, get }) {
  let score = 0, dark = 0
  for (let y = 0; y < size; y++) {
    score += linePenalty(Array.from({ length: size }, (_, x) => get(x, y)))
    score += linePenalty(Array.from({ length: size }, (_, x) => get(y, x)))
    for (let x = 0; x < size; x++) {
      const c = get(x, y)
      if (c) dark++
      if (x && y && get(x - 1, y) === c && get(x, y - 1) === c && get(x - 1, y - 1) === c) score += 3
    }
  }
  const area = size * size
  return score + 10 * (Math.ceil(Math.abs(20 * dark - 10 * area) / area) - 1)
}

test('auto mask minimizes total penalty and breaks ties by lowest index', () => {
  for (const [text, expected] of [
    ['hello1', [1058, 1286, 1035, 1137, 1215, 1215, 1050, 1214]],
    ['hello2', [1056, 1176, 1080, 1141, 1165, 1168, 1147, 1074]],
    ['tie61', [1133, 1326, 1060, 1103, 1208, 1150, 1060, 1127]],
  ]) {
    const scores = Array.from({ length: 8 }, (_, mask) => penalty(encode(text, { mask })))
    assert.deepEqual(scores, expected)
    const selected = encode(text)
    assert.equal(selected.mask, scores.indexOf(Math.min(...scores)))
    assert.equal(penalty(selected), Math.min(...scores))
  }
})
