import { strict as assert } from 'node:assert'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import zxing from '@zxing/library'
import { encode, QRError } from 'qrcode-universal/core'

const { BitMatrix, QRCodeReader, DecodeHintType, QRCodeVersion, QRCodeDecoderErrorCorrectionLevel: Ecc } = zxing
const decoder = new QRCodeReader().getDecoder()

function decode(qr, binary = false) {
  const bits = new BitMatrix(qr.size)
  for (let y = 0; y < qr.size; y++) {
    for (let x = 0; x < qr.size; x++) if (qr.get(x, y)) bits.set(x, y)
  }
  // Suppress charset guessing on arbitrary binary. Only compare the recovered bytes.
  const hints = binary ? new Map([[DecodeHintType.CHARACTER_SET, 'latin1']]) : undefined
  return decoder.decodeBitMatrix(bits, hints)
}

function fails(code, value, options) {
  assert.throws(() => encode(value, options), error => error instanceof QRError && error.code === code)
}

test('automatic and forced modes preserve the input verbatim', () => {
  for (const [input, mode] of [
    ['0012300', 'numeric'],
    ['A0 $%*+-./:Z', 'alphanumeric'],
    ['   ', 'alphanumeric'],
    ['https://example.org/qr', 'byte'],
    ['ABC\n', 'byte'],
    ['\0A\n \r\n', 'byte'],
    ['二维码🚀', 'byte'],
    ['e\u0301', 'byte'],
  ]) {
    const qr = encode(input)
    assert.equal(qr.mode, mode)
    assert.equal(qr.ecl, 'M')
    assert.equal(decode(qr).getText(), input)
  }
  for (const [mode, indicator] of [['numeric', 1], ['alphanumeric', 2], ['byte', 4]]) {
    const qr = encode('0012', { mode })
    assert.equal(qr.mode, mode)
    assert.equal(decode(qr).getRawBytes()[0] >> 4, indicator)
  }
})

test('ECI 26 costs 12 bits, enough to cross the V1-M boundary', () => {
  const text = '二维码🚀'
  const qr = encode(text)
  assert.equal(qr.version, 1)
  assert.deepEqual([...decode(qr).getRawBytes().slice(0, 3)], [0x71, 0xa4, 13])
  const longer = text + 'a'
  assert.equal(encode(longer).version, 2)
  fails('DATA_TOO_LONG', longer, { version: 1 })
  const bytes = new TextEncoder().encode(longer)
  const raw = encode(bytes)
  assert.equal(raw.version, 1)
  const output = decode(raw, true)
  assert.equal(output.getRawBytes()[0] >> 4, 4)
  assert.deepEqual(output.getByteSegments(), [bytes])
})

test('binary views only encode their own bytes and are never retained', () => {
  for (const data of [
    Uint8Array.of(13, 0, 255, 1, 10).subarray(1, 4),
    Buffer.from('A012Z').subarray(1, 4),
    runInNewContext('new Uint8Array([0, 42, 254])'),
    Object.assign(Uint8Array.of(1, 2, 3), { *[Symbol.iterator]() { yield 99 } }),
  ]) {
    const before = new Uint8Array(data)
    const qr = encode(data)
    assert.deepEqual(new Uint8Array(data), before)
    data.fill(99)
    assert.equal(qr.mode, 'byte')
    assert.deepEqual(decode(qr, true).getByteSegments(), [before])
  }
})

test('matrix has immutable metadata, private storage and integer coordinates', () => {
  const qr = encode('ABC')
  assert.ok(Object.isFrozen(qr))
  assert.deepEqual(Object.keys(qr).sort(), ['ecl', 'get', 'mask', 'mode', 'size', 'version'])
  assert.throws(() => { qr.mask = 7 }, TypeError)
  const { get } = qr
  assert.equal(get(0, 0), true)
  assert.equal(get(1, 1), false)
  for (const n of [-1, qr.size, 1.5, NaN, Infinity, '0', undefined]) {
    assert.throws(() => get(n, 0), RangeError)
    assert.throws(() => get(0, n), RangeError)
  }
})

test('invalid inputs, forced modes and options fail with stable codes', () => {
  for (const value of [
    null, undefined, 42, {}, [], '', '\uD800', '\uDC00', 'a\uD800x', '\uDC00\uD800',
    new Uint8Array(), new Int8Array(2), new Uint8ClampedArray(2), new DataView(new ArrayBuffer(2)),
    Object.defineProperty(new Uint8Array(), 'length', { value: 1 }),
  ]) fails('INVALID_INPUT', value)
  for (const version of [null, 0, -1, 1.1, 41, NaN, Infinity, '1']) fails('INVALID_OPTION', '1', { version })
  for (const mask of [null, -1, 0.5, 8, NaN, Infinity, '1']) fails('INVALID_OPTION', '1', { mask })
  for (const ecl of [null, 'm', 'LOW', 'toString', 1]) fails('INVALID_OPTION', '1', { ecl })
  for (const options of [null, false, [], 'H', { mode: 'kanji' }, { mode: 'BYTE' }, { mode: null }]) {
    fails('INVALID_OPTION', '1', options)
  }
  for (const mode of ['numeric', 'alphanumeric']) {
    fails('INVALID_OPTION', Uint8Array.of(49), { mode })
    fails('INVALID_OPTION', 'abc', { mode })
    fails('INVALID_OPTION', '12\n', { mode })
  }
})

test('auto version and fixed capacity across block, version-info and count-field thresholds', () => {
  for (const version of [1, 6, 7, 9, 10, 26, 27, 40]) {
    const spec = QRCodeVersion.getVersionForNumber(version)
    for (const ecl of ['L', 'M', 'Q', 'H']) {
      const eccWords = spec.getECBlocksForLevel(Ecc[ecl]).getTotalECCodewords()
      // One byte segment. Its header and terminator occupy 2 or 3 whole bytes.
      const capacity = spec.getTotalCodewords() - eccWords - (version < 10 ? 2 : 3)
      const options = { ecl, mask: 0 }
      for (const size of [capacity - 1, capacity]) {
        assert.equal(encode(new Uint8Array(size), options).version, version)
      }
      const over = new Uint8Array(capacity + 1)
      fails('DATA_TOO_LONG', over, { ...options, version })
      if (version < 40) assert.equal(encode(over, options).version, version + 1)
      else fails('DATA_TOO_LONG', over, options)
    }
  }
  for (const [c, max] of [['0', 7089], ['A', 4296], ['a', 2953]]) {
    const options = { ecl: 'L', mask: 0 }
    assert.equal(encode(c.repeat(max), options).version, 40)
    fails('DATA_TOO_LONG', c.repeat(max + 1), options)
  }
})

test('all 40 versions × 4 levels × 8 masks decode independently', () => {
  for (let version = 1; version <= 40; version++) {
    for (const ecl of ['L', 'M', 'Q', 'H']) {
      for (let mask = 0; mask < 8; mask++) {
        const id = 'V' + version + '-' + ecl + ' mask ' + mask
        const qr = encode('QR1', { version, ecl, mask })
        assert.equal(qr.size, 4 * version + 17, id)
        assert.equal(qr.version, version, id)
        assert.equal(qr.mask, mask, id)
        assert.equal(qr.ecl, ecl, id)
        for (const [x, y] of [[3, 3], [qr.size - 4, 3], [3, qr.size - 4]]) {
          for (let dy = -3; dy <= 3; dy++) {
            for (let dx = -3; dx <= 3; dx++) {
              assert.equal(qr.get(x + dx, y + dy), Math.max(Math.abs(dx), Math.abs(dy)) !== 2, id)
            }
          }
        }
        assert.equal(qr.get(8, qr.size - 8), true, id)
        // Bits 10–12 of the first format word carry the mask, XORed with 0x5412.
        const observed = +qr.get(4, 8) | (qr.get(3, 8) << 1) | (qr.get(2, 8) << 2)
        assert.equal(observed ^ ((0x5412 >> 10) & 7), mask, id)
        const result = decode(qr)
        assert.equal(result.getECLevel(), ecl, id)
        assert.equal(result.getText(), 'QR1', id)
      }
    }
  }
})
