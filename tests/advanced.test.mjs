import { strict as assert } from 'node:assert'
import { execFileSync } from 'node:child_process'
import test from 'node:test'
import zxing from '@zxing/library'
import { encode, QRError } from 'qrcode-universal/core'
import { encodeKanji, encodeOptimized } from 'qrcode-universal/advanced'

const decoder = new zxing.QRCodeReader().getDecoder()
const indicators = { numeric: 1, alphanumeric: 2, byte: 4, kanji: 8 }
const widths = { 1: [10, 12, 14], 2: [9, 11, 13], 4: [8, 16, 16], 8: [8, 10, 12] }
const lengthBits = (mode, v) => widths[mode][v < 10 ? 0 : v < 27 ? 1 : 2]
const payloadBits = (mode, n) => {
  if (mode === 1) return Math.ceil(n * 10 / 3)
  if (mode === 2) return Math.ceil(n * 11 / 2)
  return n * (mode === 4 ? 8 : 13)
}

// Read corrected data codewords with ZXing, then measure the actual serialized
// bit count before the terminator and padding, including all ECI indicators.
function inspect(qr, expected) {
  const bitmap = new zxing.BitMatrix(qr.size)
  for (let y = 0; y < qr.size; y++) {
    for (let x = 0; x < qr.size; x++) if (qr.get(x, y)) bitmap.set(x, y)
  }
  const decoded = decoder.decodeBitMatrix(bitmap)
  assert.equal(decoded.getText(), expected)
  assert.equal(decoded.getECLevel(), qr.ecl)
  const data = decoded.getRawBytes()
  let pos = 0
  function read(n) {
    let result = 0
    for (let i = 0; i < n; i++, pos++) result = 2 * result + ((data[pos >> 3] >> (7 - pos % 8)) & 1)
    return result
  }
  const modes = []
  while (pos + 4 <= data.length * 8) {
    const mode = read(4)
    if (mode === 0) { pos -= 4; break }
    modes.push(mode)
    if (mode === 7) {
      assert.equal(read(8), 26)
    } else {
      const n = read(lengthBits(mode, qr.version))
      pos += payloadBits(mode, n)
    }
  }
  const parts = modes.filter(m => m !== 7)
  if (parts.length === 1) assert.equal(indicators[qr.mode], parts[0])
  else assert.equal(qr.mode, 'mixed')
  return { modes, bits: pos }
}

test('QR Kanji includes both Shift_JIS ranges and the zero-valued ideographic space', () => {
  for (const value of ['漢字', '茗荷', '　', '東京カタカナひらがな']) {
    const qr = encodeKanji(value, { mask: 4, ecl: 'H' })
    assert.equal(qr.mode, 'kanji')
    assert.equal(qr.mask, 4)
    assert.equal(qr.ecl, 'H')
    assert.deepEqual(inspect(qr, value), { modes: [8], bits: 12 + 13 * value.length })
  }
  for (const value of ['ＡA', 'ﾊ', '🚀', '�', '漢1']) {
    assert.throws(() => encodeKanji(value), { code: 'INVALID_INPUT' })
  }
})

test('optimization saves a version and charges UTF-8 ECI only on the first non-ASCII byte segment', () => {
  const text = '01234567890x01234567890'
  assert.equal(encode(text).version, 2)
  const qr = encodeOptimized(text)
  assert.equal(qr.version, 1)
  assert.deepEqual(inspect(qr, text), { modes: [1, 4, 1], bits: 122 })
  const two = '🚀01234567890123456789012é'
  assert.deepEqual(inspect(encodeOptimized(two), two).modes, [7, 4, 1, 4])
  const kanji = '漢字漢字漢字'
  assert.deepEqual(inspect(encodeOptimized(kanji), kanji).modes, [8])
})

// Independent short-input oracle: enumerate every possible segment endpoint.
// The Kanji set below is specific to the test alphabet.
function minimum(text, version) {
  const chars = Array.from(text)
  const costs = Array.from({ length: chars.length + 1 }, () => [Infinity, Infinity])
  costs[0][0] = 0
  for (let i = 0; i < chars.length; i++) {
    for (let j = i + 1; j <= chars.length; j++) {
      const run = chars.slice(i, j).join('')
      for (const mode of [1, 2, 4, 8]) {
        if (mode === 1 && !/^[0-9]+$/.test(run)) continue
        if (mode === 2 && !/^[0-9A-Z $%*+.\/:-]+$/.test(run)) continue
        if (mode === 8 && !/^[漢字茗あ　]+$/.test(run)) continue
        const n = mode === 4 ? Buffer.byteLength(run) : j - i
        const bits = 4 + lengthBits(mode, version) + payloadBits(mode, n)
        for (const prev of [0, 1]) {
          const next = n > j - i ? 1 : prev
          costs[j][next] = Math.min(costs[j][next], costs[i][prev] + bits + 12 * (next - prev))
        }
      }
    }
  }
  return Math.min(...costs.at(-1))
}

test('the linear planner matches exhaustive segment costs around both version thresholds', () => {
  for (const version of [9, 10, 26, 27]) {
    for (const text of [
      'abc123', 'a123456b', 'A7-8+14/ABCxyz', '1234567890Z1234567890',
      'a漢a', 'A漢字茗あ　🚀xyz', '漢1234567890漢éABC12345é', 'x👨‍🚀漢字A00000000漢',
    ]) {
      const qr = encodeOptimized(text, { version, ecl: 'Q', mask: 0 })
      assert.equal(qr.version, version)
      assert.equal(qr.mask, 0)
      assert.equal(inspect(qr, text).bits, minimum(text, version))
    }
  }
})

test('fixed capacity, automatic group selection and maximum sizes', () => {
  const options = { ecl: 'L', mask: 0 }
  for (const [length, version] of [[552, 9], [553, 10], [3283, 26], [3284, 27], [7089, 40]]) {
    assert.equal(encodeOptimized('1'.repeat(length), options).version, version)
  }
  assert.equal(encodeKanji('漢'.repeat(1817), options).version, 40)
  assert.throws(() => encodeKanji('漢'.repeat(1818), options), { code: 'DATA_TOO_LONG' })
  assert.throws(() => encodeOptimized('a'.repeat(2954), options), { code: 'DATA_TOO_LONG' })
  for (const fn of [encodeOptimized, encodeKanji]) {
    for (const input of [null, 1, '', '\uD800', new Uint8Array([1])]) {
      assert.throws(() => fn(input), { code: 'INVALID_INPUT' })
    }
    assert.throws(() => fn('漢'.repeat(1000000)), { code: 'DATA_TOO_LONG' })
    assert.throws(() => fn('漢'.repeat(20), { version: 1 }), { code: 'DATA_TOO_LONG' })
    for (const opts of [null, { version: 0 }, { ecl: 'X' }, { mask: 9 }, { mode: 'auto' }]) {
      assert.throws(() => fn('漢', opts), e => e instanceof QRError && e.code === 'INVALID_OPTION')
    }
  }
})

test('a host without Shift_JIS still supports optimized UTF-8', () => {
  execFileSync(process.execPath, ['--input-type=module', '--eval', [
    "import assert from 'node:assert/strict'",
    "import { encodeKanji, encodeOptimized } from 'qrcode-universal/advanced'",
    'globalThis.TextDecoder = undefined',
    "assert.equal(encodeOptimized('東京').mode, 'byte')",
    "assert.throws(() => encodeKanji('東京'), { code: 'INVALID_OPTION' })",
  ].join('\n')], { cwd: new URL('..', import.meta.url) })
})
