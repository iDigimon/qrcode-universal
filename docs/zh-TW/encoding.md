# 將資料編碼為 QR Code 矩陣

[文件首頁](../README.zh-TW.md) · [互動範例](https://idigimon.github.io/qrcode-universal/?lang=zh-TW)

[English](../en/encoding.md) · [简体中文](../zh-CN/encoding.md) · **繁體中文** · [日本語](../ja/encoding.md) · [Français](../fr/encoding.md) · [Español](../es/encoding.md)

**本章目錄**

- [API 與選項](#section-1)
- [文字、位元組與模式選擇](#section-2)
- [UTF-8 與 ECI 26](#section-3)
- [容量、容錯等級與遮罩](#section-4)
- [讀取矩陣與計算尺寸](#section-5)
- [最佳化混合文字的分段方式](#section-6)
- [強制使用 QR Kanji 模式](#section-7)
- [錯誤處理](#section-8)

呼叫 `encode(value, options?)` 即可產生一個 Model 2 QR Code。編碼會同步完成，無須 DOM。變更輸出格式、色彩或像素尺寸時，可以重複使用傳回的矩陣。

```js
import { encode, toSVG, toPNG } from 'qrcode-universal'

const qr = encode('https://example.org/', { ecl: 'H' })
console.log(qr.version, qr.size, qr.mode) // 3 29 'byte'
const svg = toSVG(qr, { size: 296 })
const png = await toPNG(qr, { size: 592 })
```

<a name="section-1"></a>

## API 與選項

從套件根目錄的進入點或 `qrcode-universal/core` 匯入 `encode`。核心模組也匯出 `QRError` 和 `Input`、`EncodeOptions`、`Mode`、`Ecl`、`Mask`、`QRMatrix`、`QRErrorCode` 等型別。三個編碼函式都會傳回 `QRMatrix`。

| `EncodeOptions` 欄位 | 可接受的值 | 預設值 |
| --- | --- | --- |
| `version` | 1 到 40 的整數 | 省略時選取能容納資料的最小版本 |
| `ecl` | `Ecl`，可選 `'L'`、`'M'`、`'Q'`、`'H'` | `'M'` |
| `mode` | `'auto'` 或 `Mode` 中的 `'numeric'`、`'alphanumeric'`、`'byte'` | `'auto'` |
| `mask` | `'auto'` 或 `Mask` 中 0 到 7 的整數 | `'auto'` |

`/advanced` 模組匯出 `encodeOptimized(text, options?)`、`encodeKanji(text, options?)` 和 `AdvancedOptions = Omit<EncodeOptions, 'mode'>`。這兩個函式只接受字串，選項中不能有 `mode` 屬性，即使是 `mode: 'auto'` 也會引發錯誤。

`encodeOptimized` 使用匯出的 `OptimizeOptions` 型別，繼承 `AdvancedOptions` 並新增 `kanji?: boolean`，預設為 `true`。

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

## 文字、位元組與模式選擇

`Input` 接受非空的 `string` 或 `Uint8Array`。編號若有前置零，請以字串傳入。編碼器保留空白、大小寫和原始 Unicode 正規化形式。未配對的 UTF-16 代理碼元會遭到拒絕。

設定 `mode: 'auto'` 時，`encode` 會將整筆輸入編成一個資料區段，依下列順序選擇模式。

1. **數字模式**僅接受 ASCII 數字 `0–9`。
2. **英數字模式**接受 ASCII 數字、大寫字母 `A–Z`、一般空格和 `$%*+-./:`。
3. **位元組模式**將其他文字編碼為 UTF-8，也可直接接受任意位元組。

指定的模式必須能表示整筆輸入。二進位資料只能使用 `'auto'` 或 `'byte'`。Node.js 的 `Buffer` 可當作 `Uint8Array` 使用。編碼器只會複製傳入檢視範圍內的位元組。若使用 `ArrayBuffer`、`DataView` 或其他型別陣列，請先轉成 `Uint8Array`，並保留所需的位元組偏移量與長度。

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

## UTF-8 與 ECI 26

在位元組模式下，非 ASCII 文字會額外寫入 12 位元的 ECI 26 指示碼，宣告使用 UTF-8。ASCII 字串和原始位元組不含此指示碼。使用預設容錯等級 M 時，版本 1 可容納 14 個原始位元組。下例中，相同的位元組加上 ECI 後需要版本 2。

```js
import { encode } from 'qrcode-universal/core'

const text = '二维码🚀a'
const bytes = new TextEncoder().encode(text)
console.log(bytes.length) // 14
console.log(encode(text).version) // 2
console.log(encode(bytes).version) // 1
```

若希望掃描器依 UTF-8 解讀內容，請傳入文字。驗證二進位通訊協定時，請直接比對解碼後的位元組。掃描器推測的字元集可能會影響文字的顯示。

<a name="section-4"></a>

## 容量、容錯等級與遮罩

指定 `version` 後，編碼器只會使用該版本。省略時則可自動選擇更大的版本。容錯能力依 L、M、Q、H 的順序提高，可用資料容量也隨之減少。即使有空間提高容錯等級，編碼器仍會沿用指定的等級。加入標誌時，建議先選 H，再依實際使用尺寸測試成品。

| 單一資料區段 | L | M | Q | H |
| --- | ---: | ---: | ---: | ---: |
| 版本 1，不含 ECI 的位元組數 | 17 | 14 | 11 | 7 |

版本 40-L 的單一區段上限分別為 7,089 位數字、4,296 個 QR 英數字元、2,953 個不含 ECI 的位元組，或 1,817 個 QR Kanji 字元。額外的區段標頭和 ECI 都會占用容量，光看 JavaScript 字串長度無法判斷所需的版本。

自動遮罩會評估八種候選圖樣，選擇扣分最少的圖樣。平手時選擇編號較小者。重現測試樣本時可以固定遮罩。更換遮罩無法增加容量。

```js
import { encode } from 'qrcode-universal/core'

const bytes = new Uint8Array(15)
console.log(encode(bytes).version) // 2
console.log(encode(bytes, { version: 1, ecl: 'L' }).version) // 1
console.log(encode('hello1').mask, encode('hello2').mask) // 2 0
console.log(encode('hello1', { mask: 5 }).mask) // 5
```

<a name="section-5"></a>

## 讀取矩陣與計算尺寸

凍結的 `QRMatrix` 物件提供實際選用的 `version`、`ecl`、`mask`、`mode` 和 `size`。每邊有 `17 + 4 × version` 個模組，範圍為 21 到 177，不含靜區。`get(x, y)` 遇到深色模組會傳回 `true`。原點位於左上角，x 向右遞增，y 向下遞增。兩個座標都必須是 0 到 `size - 1` 之間的整數。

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

若每個模組占 8 像素，先在四周各加上至少 4 個淺色模組作為靜區，再乘以 8。版本 1 的圖片邊長為 `(21 + 8) × 8 = 232` 像素。繪製時會依整數倍縮放並將網格置中，實際輸出的邊長上限為 4,096 像素。增加像素尺寸不會改變資料容量。JSON 無法保留 `get` 方法，透過 JSON 傳輸時請傳遞原始資料和選項，再於接收端重新編碼。

<a name="section-6"></a>

## 最佳化混合文字的分段方式

`encodeOptimized` 使用動態規劃，讓資料、區段標頭和 ECI 的總位元數最少。它會比較數字、英數字、UTF-8 位元組和可用的 Kanji 區段。字元計數欄位的長度在版本 10 和 27 時會改變，因此編碼器會分別計算適用的版本群組。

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

小寫字母 `x` 會讓一般編碼器將整筆輸入編成單一位元組區段。將兩串數字各編成一段，中間只留一個位元組，總共只要 122 位元，版本 1-M 就能容納。資料區段超過一個時，`mode` 為 `'mixed'`。只有一個區段時，則會傳回實際使用的模式。ECI 26 只會在第一個含非 ASCII 文字的位元組區段之前寫入一次。

不同的掃描器對部分 Shift_JIS 字元的解讀可能不同。`encodeOptimized` 預設以 UTF-8 編碼 `①` 等擴充字元和 `～` 等對應方式不一的符號。傳入 `kanji: false` 可完全停用 Kanji 區段，同時保留數字和英數字區段的最佳化。使用 UTF-8 可能需要更高的 QR Code 版本。

<a name="section-7"></a>

## 強制使用 QR Kanji 模式

`encodeKanji` 使用 13 位元儲存每個符合條件的字元。執行環境必須支援 `TextDecoder('shift_jis')`，而且字元必須能對應至 QR Code 允許的雙位元組範圍 `0x8140–0x9FFC` 或 `0xE040–0xEBBF`。部分假名和標點符號也符合條件。此模式無法容納 ASCII 字元、半形片假名或表情符號。

```js
import { encodeKanji } from 'qrcode-universal/advanced'

const qr = encodeKanji('東京カタカナ', { ecl: 'Q' })
console.log(qr.mode, qr.version) // kanji 1
```

若輸入包含多種文字，或執行環境不支援 Shift_JIS，請使用 `encodeOptimized`。它會略過無法使用的 Kanji 候選區段，仍可將 Unicode 文字編碼為 UTF-8。

`encodeKanji` 會使用執行環境提供的完整對應表。如果文字包含擴充字元或對應方式不一的符號，請在目標掃描器上核對解碼結果。

<a name="section-8"></a>

## 錯誤處理

編碼錯誤會同步拋出。捕捉 `QRError` 後，請檢查 `error.code`，避免依賴錯誤訊息的措辭。

| 錯誤 | 處理方式 |
| --- | --- |
| `INVALID_INPUT` | 檢查長度為零的輸入、格式錯誤的 Unicode、不支援的輸入型別，或超出 Kanji 字元集的字元。 |
| `INVALID_OPTION` | 檢查選項的型別、範圍與大小寫，並確認指定模式與輸入相符。使用 `encodeKanji` 時也要確認執行環境支援 Shift_JIS。 |
| `DATA_TOO_LONG` | 若可接受更大的圖碼，請取消固定版本。也可嘗試最佳化文字分段或縮短內容。 |
| `RangeError` | 確認 `get(x, y)` 的座標在矩陣內。這是原生例外。 |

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

重試時會保留容錯等級 M，其他例外則會繼續往外拋出。若資料超出 M 級最大版本的容量，第二次呼叫仍會失敗。

---

[← 瀏覽器與 Node.js](recipes.md) · [文件首頁](../README.zh-TW.md) · [繪製與樣式 →](rendering.md)
