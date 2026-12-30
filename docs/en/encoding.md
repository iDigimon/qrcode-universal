# Encoding data into a QR matrix

[Documentation](../README.md) · [Live demo](https://idigimon.github.io/qrcode-universal/?lang=en)

**English** · [简体中文](../zh-CN/encoding.md) · [繁體中文](../zh-TW/encoding.md) · [日本語](../ja/encoding.md) · [Français](../fr/encoding.md) · [Español](../es/encoding.md)

**In this chapter**

- [API and options](#section-1)
- [Text, bytes, and mode selection](#section-2)
- [UTF-8 and ECI 26](#section-3)
- [Capacity, correction level, and mask](#section-4)
- [Reading and sizing the matrix](#section-5)
- [Optimizing mixed text](#section-6)
- [Requiring QR Kanji mode](#section-7)
- [Handling failures](#section-8)

Call `encode(value, options?)` to create a single Model 2 QR code. Encoding is synchronous and needs no DOM. Reuse the returned matrix when you change the output format, colors, or pixel size.

```js
import { encode, toSVG, toPNG } from 'qrcode-universal'

const qr = encode('https://example.org/', { ecl: 'H' })
console.log(qr.version, qr.size, qr.mode) // 3 29 'byte'
const svg = toSVG(qr, { size: 296 })
const png = await toPNG(qr, { size: 592 })
```

<a name="section-1"></a>

## API and options

Import `encode` from the root package or `qrcode-universal/core`. The core entry also exports `QRError` and the types `Input`, `EncodeOptions`, `Mode`, `Ecl`, `Mask`, `QRMatrix`, and `QRErrorCode`. All three encoders return a `QRMatrix`.

| `EncodeOptions` field | Accepted values | Default |
| --- | --- | --- |
| `version` | Integer from 1 to 40 | Omit to choose the smallest version that fits |
| `ecl` | `Ecl`, one of `'L'`, `'M'`, `'Q'`, `'H'` | `'M'` |
| `mode` | `'auto'` or a `Mode` of `'numeric'`, `'alphanumeric'`, or `'byte'` | `'auto'` |
| `mask` | `'auto'` or a `Mask` integer from 0 to 7 | `'auto'` |

The `/advanced` entry exports `encodeOptimized(text, options?)`, `encodeKanji(text, options?)`, and `AdvancedOptions = Omit<EncodeOptions, 'mode'>`. Both functions require a string and reject a `mode` property, even `mode: 'auto'`.

For `encodeOptimized`, the exported `OptimizeOptions` type extends `AdvancedOptions` with `kanji?: boolean` (default `true`).

```ts
import { encode, type EncodeOptions, type Input, type QRMatrix } from 'qrcode-universal/core'
import { encodeOptimized, type OptimizeOptions } from 'qrcode-universal/advanced'

const value: Input = '00042'
const options: EncodeOptions = { ecl: 'M', mode: 'numeric', mask: 'auto' }
const qr: QRMatrix = encode(value, options)
const advanced: OptimizeOptions = { ecl: 'M', version: 1 }
const compact: QRMatrix = encodeOptimized('01234567890x01234567890', advanced)
```

<a name="section-2"></a>

## Text, bytes, and mode selection

`Input` accepts a nonempty `string` or `Uint8Array`. Use a string for identifiers with leading zeros. The encoder preserves whitespace, case, and Unicode normalization. An unpaired UTF-16 surrogate is invalid.

With `mode: 'auto'`, `encode` picks one data segment for the entire input. It checks these cases in order.

1. **Numeric** accepts only ASCII digits `0–9`.
2. **Alphanumeric** accepts ASCII digits, uppercase `A–Z`, the ordinary space, and `$%*+-./:`.
3. **Byte** encodes other text as UTF-8 and accepts arbitrary bytes.

A forced mode must fit the entire input. Binary input accepts only `'auto'` and `'byte'`. Node.js `Buffer` works as a `Uint8Array`. Only the bytes in the supplied view are copied. Convert an `ArrayBuffer`, `DataView`, or another typed array to a `Uint8Array` first, preserving the intended offset and length.

```js
import { encode } from 'qrcode-universal/core'

console.log(encode('00042').mode) // numeric
console.log(encode('ORDER-042').mode) // alphanumeric
console.log(encode('Order-042').mode) // byte
console.log(encode('00042', { mode: 'byte' }).mode) // byte

const frame = Uint8Array.of(99, 0, 255, 1, 99)
const qr = encode(frame.subarray(1, 4)) // Encodes 0, 255, 1
frame.fill(0) // The matrix is unchanged.
```

<a name="section-3"></a>

## UTF-8 and ECI 26

Non-ASCII text in byte mode adds a 12-bit ECI 26 indicator to declare UTF-8. ASCII strings and raw bytes have no such indicator. At the default M level, version 1 holds 14 raw bytes. The same bytes plus ECI require version 2 in this example.

```js
import { encode } from 'qrcode-universal/core'

const text = '二维码🚀a'
const bytes = new TextEncoder().encode(text)
console.log(bytes.length) // 14
console.log(encode(text).version) // 2
console.log(encode(bytes).version) // 1
```

Use text when a scanner should interpret the data as UTF-8. For binary protocols, compare the decoded bytes directly. A scanner's guessed character set can change the displayed text.

<a name="section-4"></a>

## Capacity, correction level, and mask

A fixed `version` is exact. Omit it to allow a larger code. From L through M and Q to H, stronger error correction leaves less room for data. The encoder keeps the requested level even if a stronger one would fit. For a logo, start with H and test the final image at its intended size.

| Single segment | L | M | Q | H |
| --- | ---: | ---: | ---: | ---: |
| Version 1, bytes without ECI | 17 | 14 | 11 | 7 |

At version 40-L the individual maxima are 7,089 digits, 4,296 QR alphanumeric characters, 2,953 bytes without ECI, or 1,817 QR Kanji characters. Additional segment headers and ECI consume capacity. JavaScript string length alone cannot predict the version.

Automatic masking scores all eight candidates and selects the lowest penalty, breaking ties by lowest index. A fixed mask is useful when reproducing a fixture. It cannot increase capacity.

```js
import { encode } from 'qrcode-universal/core'

const bytes = new Uint8Array(15)
console.log(encode(bytes).version) // 2
console.log(encode(bytes, { version: 1, ecl: 'L' }).version) // 1
console.log(encode('hello1').mask, encode('hello2').mask) // 2 0
console.log(encode('hello1', { mask: 5 }).mask) // 5
```

<a name="section-5"></a>

## Reading and sizing the matrix

The frozen `QRMatrix` object exposes the selected `version`, `ecl`, `mask`, `mode`, and `size`. Its side measures `17 + 4 × version` modules, from 21 to 177, excluding the quiet zone. `get(x, y)` returns `true` for a dark module. Columns increase to the right and rows increase downward from the top left. Both coordinates must be integers from 0 through `size - 1`.

```js
import { encode, toSVG } from 'qrcode-universal'

const qr = encode('ORDER-042')
const row = Array.from({ length: qr.size }, (_, x) => qr.get(x, 0))
console.log(row[0], row[1]) // true true
const margin = 4
const size = (qr.size + 2 * margin) * 8
console.log(size) // 232
const svg = toSVG(qr, { size, margin })
```

For eight pixels per module, include at least four light modules on each side before multiplying by eight. Version 1 then needs `(21 + 8) × 8 = 232` pixels per side. The renderers center the grid at an integer scale and limit the physical side to 4,096 pixels. Increasing the pixel size does not change the data capacity. Across a JSON boundary, send the original data and options and encode again, since JSON cannot preserve `get`.

<a name="section-6"></a>

## Optimizing mixed text

`encodeOptimized` uses dynamic programming to minimize the number of bits occupied by the data, segment headers, and ECI. It compares numeric, alphanumeric, UTF-8 byte, and available Kanji segments. The character count fields change at versions 10 and 27, so the encoder evaluates each applicable version group separately.

```js
import { encode } from 'qrcode-universal/core'
import { encodeOptimized } from 'qrcode-universal/advanced'

const text = '01234567890x01234567890'
const plain = encode(text)
const compact = encodeOptimized(text)
console.log(plain.mode, plain.version) // byte 2
console.log(compact.mode, compact.version) // mixed 1
console.log(encodeOptimized('東京①～', { kanji: false }).mode) // byte
```

The lowercase `x` makes the regular encoder use a single byte segment. Two numeric segments around a one-byte segment need just 122 bits, enough for version 1-M. `mode` is `'mixed'` for multiple data segments. A single segment reports its actual mode. ECI 26 appears only once, before the first byte segment containing non-ASCII text.

Readers differ on some Shift_JIS characters. By default `encodeOptimized` uses UTF-8 for extensions such as `①` and ambiguous symbols such as `～`. To avoid Kanji segments entirely, pass `kanji: false`. The encoder still optimizes numeric and alphanumeric runs. UTF-8 may require a larger version.

<a name="section-7"></a>

## Requiring QR Kanji mode

`encodeKanji` stores each eligible character in 13 bits. It requires a working `TextDecoder('shift_jis')` and a mapping in the QR double-byte ranges `0x8140–0x9FFC` or `0xE040–0xEBBF`. Eligible characters include some kana and punctuation. ASCII, half-width katakana, and emoji cannot appear in this mode.

```js
import { encodeKanji } from 'qrcode-universal/advanced'

const qr = encodeKanji('東京カタカナ', { ecl: 'Q' })
console.log(qr.mode, qr.version) // kanji 1
```

For mixed scripts or platforms without Shift_JIS support, use `encodeOptimized`. It skips unavailable Kanji candidates and can still encode Unicode as UTF-8.

`encodeKanji` uses the full mapping available on the host. Check the decoded text on the intended readers if it includes extensions or ambiguous symbols.

<a name="section-8"></a>

## Handling failures

Encoding errors are thrown synchronously. Check `error.code` on `QRError` instead of matching the message.

| Error | How to respond |
| --- | --- |
| `INVALID_INPUT` | Check for empty data, malformed Unicode, unsupported input types, or characters outside the required Kanji repertoire. |
| `INVALID_OPTION` | Check option types, ranges, case, a forced mode incompatible with the input, or missing Shift_JIS support for `encodeKanji`. |
| `DATA_TOO_LONG` | Remove the fixed version if a larger symbol is acceptable, try optimized text segmentation, or shorten the payload. |
| `RangeError` | Keep `get(x, y)` inside the matrix. This coordinate error is a native exception. |

```js
import { encode, QRError } from 'qrcode-universal/core'

function preferVersionOne(value) {
  try {
    return encode(value, { version: 1, ecl: 'M' })
  } catch (error) {
    if (!(error instanceof QRError) || error.code !== 'DATA_TOO_LONG') throw error
    return encode(value, { ecl: 'M' })
  }
}

console.log(preferVersionOne(new Uint8Array(15)).version) // 2
```

The retry preserves level M and lets other exceptions propagate. If the payload exceeds the largest symbol at M, the second call also throws.

---

[← Browser and Node.js](recipes.md) · [Documentation](../README.md) · [Rendering and styling →](rendering.md)
