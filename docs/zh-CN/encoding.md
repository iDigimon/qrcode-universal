# 将数据编码为二维码矩阵

[文档首页](../README.zh-CN.md) · [在线示例](https://idigimon.github.io/qrcode-universal/?lang=zh-CN)

[English](../en/encoding.md) · **简体中文** · [繁體中文](../zh-TW/encoding.md) · [日本語](../ja/encoding.md) · [Français](../fr/encoding.md) · [Español](../es/encoding.md)

**本章目录**

- [API 与选项](#section-1)
- [文本、字节与模式选择](#section-2)
- [UTF-8 与 ECI 26](#section-3)
- [容量、纠错级别与掩码](#section-4)
- [读取矩阵与计算尺寸](#section-5)
- [优化混合文本分段](#section-6)
- [强制使用 QR Kanji 模式](#section-7)
- [错误处理](#section-8)

调用 `encode(value, options?)` 生成一个 Model 2 二维码。编码同步完成，无需 DOM。切换输出格式、颜色或像素尺寸时，可以复用返回的矩阵。

```js
import { encode, toSVG, toPNG } from 'qrcode-universal'

const qr = encode('https://example.org/', { ecl: 'H' })
console.log(qr.version, qr.size, qr.mode) // 3 29 'byte'
const svg = toSVG(qr, { size: 296 })
const png = await toPNG(qr, { size: 592 })
```

<a name="section-1"></a>

## API 与选项

从包的根入口或 `qrcode-universal/core` 导入 `encode`。核心入口还导出 `QRError` 及类型 `Input`、`EncodeOptions`、`Mode`、`Ecl`、`Mask`、`QRMatrix` 和 `QRErrorCode`。三个编码函数都返回 `QRMatrix`。

| `EncodeOptions` 字段 | 允许的值 | 默认值 |
| --- | --- | --- |
| `version` | 1 到 40 的整数 | 省略时选择能容纳数据的最小版本 |
| `ecl` | `Ecl`，可选 `'L'`、`'M'`、`'Q'`、`'H'` | `'M'` |
| `mode` | `'auto'` 或 `Mode` 中的 `'numeric'`、`'alphanumeric'`、`'byte'` | `'auto'` |
| `mask` | `'auto'` 或 `Mask` 中 0 到 7 的整数 | `'auto'` |

`/advanced` 入口导出 `encodeOptimized(text, options?)`、`encodeKanji(text, options?)` 和 `AdvancedOptions = Omit<EncodeOptions, 'mode'>`。这两个函数只接受字符串，选项中不能包含 `mode`，即使写成 `mode: 'auto'` 也会报错。

`encodeOptimized` 使用导出的 `OptimizeOptions` 类型，它在 `AdvancedOptions` 的基础上增加了 `kanji?: boolean`，默认为 `true`。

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

## 文本、字节与模式选择

`Input` 接受非空的 `string` 或 `Uint8Array`。有前导零的编号请用字符串传入。编码器保留空白、大小写和原始 Unicode 规范化形式。未配对的 UTF-16 代理码元会被拒绝。

设置 `mode: 'auto'` 时，`encode` 将整个输入编码为一个数据段，按以下顺序选择模式。

1. **数字模式**只接受 ASCII 数字 `0–9`。
2. **字母数字模式**接受 ASCII 数字、大写字母 `A–Z`、普通空格以及 `$%*+-./:`。
3. **字节模式**将其他文本编码为 UTF-8，也可直接接收任意字节。

强制选择的模式必须能表示整个输入。二进制输入只接受 `'auto'` 或 `'byte'`。Node.js 的 `Buffer` 可以作为 `Uint8Array` 使用。编码器只复制传入视图范围内的字节。使用 `ArrayBuffer`、`DataView` 或其他类型化数组时，请先转换为 `Uint8Array`，并保留所需的字节偏移量和长度。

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

## UTF-8 与 ECI 26

在字节模式下，非 ASCII 文本会额外写入 12 位的 ECI 26 标识，声明使用 UTF-8。ASCII 字符串和原始字节不带该标识。使用默认纠错级别 M 时，版本 1 可以容纳 14 个原始字节。下面的例子中，相同字节加上 ECI 后需要版本 2。

```js
import { encode } from 'qrcode-universal/core'

const text = '二维码🚀a'
const bytes = new TextEncoder().encode(text)
console.log(bytes.length) // 14
console.log(encode(text).version) // 2
console.log(encode(bytes).version) // 1
```

希望扫码器按 UTF-8 解释内容时，请传入文本。验证二进制协议时，直接比较解码后的字节。扫码器猜测的字符集可能影响显示的文本。

<a name="section-4"></a>

## 容量、纠错级别与掩码

指定 `version` 后，编码器严格使用该版本。省略时允许自动选择更大的版本。纠错能力按 L、M、Q、H 依次增强，可用数据容量相应减小。即使还能容纳更高级别的纠错数据，编码器也会保留指定级别。添加 Logo 时建议从 H 开始，并按实际使用尺寸测试最终图片。

| 单个数据段 | L | M | Q | H |
| --- | ---: | ---: | ---: | ---: |
| 版本 1，无 ECI 的字节数 | 17 | 14 | 11 | 7 |

版本 40-L 的单段上限分别为 7,089 位数字、4,296 个二维码字母数字字符、2,953 个不含 ECI 的字节或 1,817 个 QR Kanji 字符。额外的段头和 ECI 都会占用容量，仅凭 JavaScript 字符串长度无法确定所需版本。

自动掩码会对八种候选方案评分，选择罚分最低的一种。同分时选择编号较小者。复现测试样本时可以固定掩码。更换掩码无法增加容量。

```js
import { encode } from 'qrcode-universal/core'

const bytes = new Uint8Array(15)
console.log(encode(bytes).version) // 2
console.log(encode(bytes, { version: 1, ecl: 'L' }).version) // 1
console.log(encode('hello1').mask, encode('hello2').mask) // 2 0
console.log(encode('hello1', { mask: 5 }).mask) // 5
```

<a name="section-5"></a>

## 读取矩阵与计算尺寸

冻结的 `QRMatrix` 对象提供实际选用的 `version`、`ecl`、`mask`、`mode` 和 `size`。每边有 `17 + 4 × version` 个模块，范围为 21 到 177，不含静区。`get(x, y)` 在深色模块上返回 `true`。原点在左上角，列号向右递增，行号向下递增。两个坐标都必须为 0 到 `size - 1` 之间的整数。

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

若每个模块占 8 像素，先在每边加上至少 4 个浅色模块作为静区，再乘以 8。版本 1 的图片边长为 `(21 + 8) × 8 = 232` 像素。渲染器按整数倍缩放并将网格居中，实际输出边长上限为 4,096 像素。提高像素尺寸不会改变数据容量。通过 JSON 传输时，请传递原始数据和选项，在接收端重新编码，因为 JSON 无法保留 `get` 方法。

<a name="section-6"></a>

## 优化混合文本分段

`encodeOptimized` 通过动态规划最小化数据、段头和 ECI 的总位数。它会比较数字、字母数字、UTF-8 字节和可用的 Kanji 分段方案。字符计数字段的长度在版本 10 和 27 发生变化，因此编码器会分别计算适用的各个版本组。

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

小写字母 `x` 会使常规编码器将整个输入编码为一个字节段。若在单字节段两侧各使用一个数字段，总共只需 122 位，版本 1-M 即可容纳。存在多个数据段时，`mode` 为 `'mixed'`。单段则报告实际模式。ECI 26 只在第一个包含非 ASCII 文本的字节段之前写入一次。

不同扫码器对部分 Shift_JIS 字符的解析结果可能不同。`encodeOptimized` 默认使用 UTF-8 编码 `①` 等扩展字符和 `～` 等映射有歧义的符号。传入 `kanji: false` 可完全禁用 Kanji 分段，同时保留数字和字母数字分段优化。使用 UTF-8 可能需要更高的二维码版本。

<a name="section-7"></a>

## 强制使用 QR Kanji 模式

`encodeKanji` 用 13 位表示每个符合条件的字符。运行环境必须支持 `TextDecoder('shift_jis')`，且字符必须能映射到二维码允许的双字节范围 `0x8140–0x9FFC` 或 `0xE040–0xEBBF`。部分假名和标点也符合条件。ASCII 字符、半角片假名和表情符号不能用于此模式。

```js
import { encodeKanji } from 'qrcode-universal/advanced'

const qr = encodeKanji('東京カタカナ', { ecl: 'Q' })
console.log(qr.mode, qr.version) // kanji 1
```

输入包含多种文字，或运行环境不支持 Shift_JIS 时，请使用 `encodeOptimized`。它会跳过不可用的 Kanji 候选方案，仍能使用 UTF-8 编码 Unicode 文本。

`encodeKanji` 使用运行环境提供的完整映射。如果文本含有扩展字符或映射有歧义的符号，请在目标扫码器上核对解码结果。

<a name="section-8"></a>

## 错误处理

编码错误同步抛出。捕获 `QRError` 后，根据 `error.code` 判断原因，避免依赖错误消息的措辞。

| 错误 | 处理方式 |
| --- | --- |
| `INVALID_INPUT` | 检查空输入、无效 Unicode、不支持的输入类型，或超出 Kanji 字符集的字符。 |
| `INVALID_OPTION` | 检查选项类型、范围和大小写，确认强制模式与输入相符。使用 `encodeKanji` 时还需确认运行环境支持 Shift_JIS。 |
| `DATA_TOO_LONG` | 若允许更大尺寸，取消固定版本。也可尝试优化文本分段或缩短内容。 |
| `RangeError` | 确保 `get(x, y)` 的坐标位于矩阵内。此处抛出的是原生异常。 |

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

重试时保留 M 级纠错，其他异常继续向外抛出。如果内容超出 M 级最大版本的容量，第二次调用仍会失败。

---

[← 浏览器与 Node.js](recipes.md) · [文档首页](../README.zh-CN.md) · [渲染与样式 →](rendering.md)
