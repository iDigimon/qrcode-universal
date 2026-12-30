import { strict as assert } from 'node:assert'
import test from 'node:test'
import zxing from '@zxing/library'
import { encode } from 'qrcode-universal/core'
import { checkLogoPlacement } from 'qrcode-universal'
import { getSVGParts } from 'qrcode-universal/svg'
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

test('placement checks need no pixels and match the renderer across all versions', () => {
  const src = './logo.svg'
  for (let version = 1; version <= 40; version++) {
    const qr = encode('A', { version, ecl: 'H', mask: 0 })
    const reserved = QRCodeVersion.getVersionForNumber(version).buildFunctionPattern()
    const center = Math.floor(qr.size / 2)
    const side = version === 1 ? 1 : 2 * Math.ceil(qr.size / 20) - 1
    const extent = (side - 1) / 2 + 1
    let blocked = false
    for (let i = -extent; i <= extent; i++) {
      for (let j = -extent; j <= extent; j++) blocked ||= reserved.get(center + i, center + j)
    }
    if (blocked) {
      assert.throws(() => checkLogoPlacement(qr), { code: 'LOGO_OVERLAP' })
      assert.throws(() => getSVGParts(qr, { logo: { src } }), { code: 'LOGO_OVERLAP' })
    } else {
      assert.equal(checkLogoPlacement(qr), undefined)
      const { logo } = getSVGParts(qr, { logo: { src } })
      assert.equal(logo.width, side)
      assert.equal(logo.plate.width, side + 2)
    }
  }
  const v1 = encode('A')
  assert.throws(() => checkLogoPlacement(v1, { width: 3 }), { code: 'LOGO_OVERLAP' })
  assert.equal(getSVGParts(v1, { logo: { src, padding: 0 } }).logo.width, 3)
  assert.equal(getSVGParts(v1, { logo: { src, excavate: false } }).logo.width, 3)
  for (const options of [{ height: 1.5 }, { width: 1n }, { y: null }, { padding: Symbol() }]) {
    assert.throws(() => checkLogoPlacement(v1, options), { code: 'INVALID_OPTION' })
  }
  assert.throws(() => checkLogoPlacement(null), { code: 'INVALID_INPUT' })
  assert.throws(() => checkLogoPlacement(v1, null), { code: 'INVALID_OPTION' })
  let reads = 0
  const dynamic = { src, width: 1, get x() { return ++reads === 1 ? 10 : NaN } }
  assert.equal(getSVGParts(v1, { logo: dynamic }).logo.x, 10)
  assert.equal(reads, 1)
  const v7 = encode('A', { version: 7 })
  assert.throws(() => checkLogoPlacement(v7, { width: 1, excavate: false }), { code: 'LOGO_OVERLAP' })
  checkLogoPlacement(v7, { width: 3, x: 11, y: 11 })
})

test('decimal padding at an integer boundary respects adjacent function modules', () => {
  const v2 = encode('A', { version: 2 })
  const placement = { x: 8.2, y: 11, width: 1, padding: 1.2 }
  checkLogoPlacement(v2, placement)
  const src = './logo.svg'
  assert.equal(getSVGParts(v2, { logo: { src, ...placement } }).logo.plate.x, 7)
  for (const [x, y] of [[8.12, 11], [11, 8.12]]) {
    const logo = { src, x, y, width: 1, padding: 1.12 }
    checkLogoPlacement(v2, logo)
    const { plate } = getSVGParts(v2, { logo }).logo
    assert.equal(x === 8.12 ? plate.x : plate.y, 7)
  }
  const edge = { src, x: 0.56, y: 10, width: 5, height: 1, padding: 0.44 }
  assert.equal(getSVGParts(encode('A'), { logo: edge }).logo.plate.width, 6)
  for (const options of [
    { ...placement, x: 8.2 - 2e-15 },
    { ...placement, padding: 1.2000000000000002 },
    { ...placement, x: 7 - 1e-15, padding: 0 },
    { ...edge, x: 0.56 + 1e-15 },
  ]) {
    assert.throws(() => checkLogoPlacement(v2, options), { code: 'LOGO_OVERLAP' })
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
