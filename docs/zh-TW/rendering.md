# 繪製 QR Code 與設定樣式

[文件首頁](../README.zh-TW.md) · [互動範例](https://idigimon.github.io/qrcode-universal/?lang=zh-TW)

[English](../en/rendering.md) · [简体中文](../zh-CN/rendering.md) · **繁體中文** · [日本語](../ja/rendering.md) · [Français](../fr/rendering.md) · [Español](../es/rendering.md)

**本章目錄**

- [尺寸、靜區與像素對齊](#section-1)
- [顏色與漸層](#section-2)
- [SVG 字串與可重複使用的繪圖資料](#section-3)
- [PNG 位元組與串流輸出](#section-4)
- [Canvas 與裝置像素比](#section-5)
- [標誌來源與載入方式](#section-6)
- [標誌位置與功能圖案保護](#section-7)
- [常見錯誤](#section-8)

資料只需編碼一次。調整顏色、尺寸或輸出格式時，可重複使用同一個 `QRMatrix`。需要縮放時選 SVG，需要可直接儲存的圖片位元組時選 PNG，需要在原處反覆更新預覽時選 Canvas。

```js
import { encode, toSVG, toPNG } from 'qrcode-universal'

const qr = encode('https://example.org/', { version: 3, ecl: 'H' })
const style = { size: (qr.size + 8) * 8, margin: 4, dark: '#183c34' }
const svg = toSVG(qr, style)
const png = await toPNG(qr, style)
```

<a name="section-1"></a>

## 尺寸、靜區與像素對齊

QR Code 網格中的每個小方格稱為一個模組。`qr.size` 表示每邊的模組數，不含靜區。`size` 是包含靜區的輸出邊長，須為 1 到 4096 的整數，預設為 256。`margin` 表示**每一側**靜區的模組數，須為整數，預設值與最小值都是 4。

SVG 與 PNG 的 `side` 等於 `size`。Canvas 使用 `Math.round(size * pixelRatio)`。繪製時先算出每個模組能容納的最大整數像素邊長，再將 QR Code 置中。

```text
scale = floor(side / (qr.size + 2 * margin))
origin = floor((side - qr.size * scale) / 2)
```

`side` 必須讓包含兩側靜區在內的每個模組至少佔 1 像素，且不能超過 4096。上例中，版本 3 每邊有 29 個模組。邊長為 296 像素時，每個模組佔 8 像素，起點偏移 32 像素。邊長為 257 像素時，比例為 6，起點偏移 41 像素。無法均分的 1 像素留在右側與底部。

<a name="section-2"></a>

## 顏色與漸層

`dark` 預設為 `#000000`，`light` 預設為 `#ffffff`。顏色格式為 `#` 加六位十六進位數字。只有 `light` 還可設為 `'transparent'`。使用透明背景時，請在實際顯示的底色上檢查對比度。

設定 `gradient` 後，漸層會取代單色前景。必須同時指定 `startColor` 和 `endColor`。`'linear'` 從 QR Code 左上角漸變到右下角。`'radial'` 從中心向外漸變，半徑達到 QR Code 寬度的一半時使用終點色。兩者都不包含靜區。單色前景或漸層的任一端點都不能與不透明背景同色。通過檢查後仍須確認對比度是否足夠。

<a name="section-3"></a>

## SVG 字串與可重複使用的繪圖資料

`toSVG` 同步回傳完整的 SVG 字串。使用漸層或 `borderRadius` 大於 0 的標誌時，必須提供非空白的 `idPrefix`。同一頁面上的每個行內 SVG 應使用不同的前綴，伺服器端和用戶端則須保持一致。繪製時會將前綴的 UTF-8 位元組轉為十六進位，並加上 `-fg` 和 `-clip` 後綴以產生參照 ID。

```js
import { encode } from 'qrcode-universal/core'
import { getSVGParts, toSVG } from 'qrcode-universal/svg'

const qr = encode('https://example.org/', { version: 3, ecl: 'H' })
const options = {
  size: 296,
  gradient: { type: 'linear', startColor: '#192853', endColor: '#6a1c7d' },
  idPrefix: 'ticket-42',
}
const markup = toSVG(qr, options)
const parts = getSVGParts(qr, options)
console.log(parts.scale, parts.origin, parts.gradient.id)
```

`getSVGParts` 回傳建立自訂 SVG 節點樹所需的幾何資料與參照。選用欄位會隨著對應功能啟用而出現。

| 欄位 | 意義 |
| --- | --- |
| `size`, `origin`, `scale` | 輸出邊長（像素）、距左邊與上邊的偏移量（像素）、每個模組的像素數。 |
| `dark`, `light` | 正規化後的前景色與背景色。 |
| `d` | 以模組為座標單位的水平連續線段。使用 `fill="none"`，筆畫寬度為 1 個模組，線段端點樣式設為 `butt`。 |
| `gradient?` | `type`、`startColor`、`endColor`、產生的 `id` 和網格寬度 `modules`。用 `url(#…)` 參照漸層作為筆畫顏色。 |
| `logo?` | `href`、`x`、`y`、`width`、`height`、`borderRadius`，以及選用的 `clipId` 和 `crossOrigin`。位置與尺寸以模組為單位。 |
| `logo.plate?` | 矩形底板，包含以模組為單位的 `x`、`y`、`width`、`height` 和填色 `fill`。 |

先以輸出像素繪製背景。將回傳值代入 `translate(origin origin) scale(scale)`，套用至路徑、標誌底板與圖片。有 `clipId` 時用 `url(#…)` 參照裁切路徑。QR Code 路徑仍包含標誌下方的模組，因此最後再繪製底板與圖片。

<a name="section-4"></a>

## PNG 位元組與串流輸出

`toPNG` 回傳 `Promise<PNGBytes>`。每個結果都是具有獨立 `ArrayBuffer` 的 `Uint8Array`，可直接用於 `new Blob([bytes], { type: 'image/png' })`。產生 PNG 無須 DOM 或 Canvas。單色圖使用 1 位元灰階或索引色。加入標誌或漸層後使用 RGB 或 RGBA。

```js
import { createWriteStream } from 'node:fs'
import { pipeline } from 'node:stream/promises'
import { encode } from 'qrcode-universal/core'
import { toPNG, toPNGStream } from 'qrcode-universal/png'

const qr = encode('https://example.org/')
const bytes = await toPNG(qr, { size: 512, compression: 'store' })
await pipeline(toPNGStream(qr, { size: 2048 }), createWriteStream('ticket.png'))
```

`compression: 'auto'` 在 `CompressionStream` 與 `ReadableStream` 均可用時使用原生 deflate，否則透過 JavaScript 寫入未壓縮的資料區塊。`'store'` 一律寫入未壓縮區塊。若原生壓縮在執行中失敗，操作會回報錯誤。

`toPNGStream` 回傳非同步產生器，首次讀取時驗證參數。依序讀取所有區塊才能取得一張完整的 PNG。提前離開 `for await` 迴圈會取消進行中的壓縮。迭代失敗或提前結束時，應捨棄已輸出的不完整資料。

可以傳入其他 iframe 建立的標誌像素陣列。`toPNG` 在呼叫時讀取像素，`toPNGStream` 在首次呼叫 `next()` 時讀取。對應的呼叫傳回後即可重複使用原陣列，無須等待壓縮完成。

<a name="section-5"></a>

## Canvas 與裝置像素比

`drawCanvas(canvas, qr, options)` 會重設畫布緩衝區，回傳 `void`。請使用專用畫布，另外設定 CSS 顯示尺寸。`pixelRatio` 預設為 1，須為有限正數。以下瀏覽器範例為裝置像素比設定上限，避免緩衝區超過尺寸限制。

```js
import { encode, drawCanvas } from 'qrcode-universal'

const canvas = document.createElement('canvas')
document.body.append(canvas)
const size = 296
canvas.style.width = canvas.style.height = size + 'px'
const pixelRatio = Math.min(window.devicePixelRatio || 1, 4096 / size)
drawCanvas(canvas, encode('https://example.org/'), { size, pixelRatio })
```

### Path2D 與伺服器端 Canvas

`path2D: 'auto'` 優先使用相容的原生路徑，無法使用時則透過 `fillRect` 逐段繪製橫向連續區域。設為 `'off'` 可強制繪製矩形，也可傳入每次都會回傳具備 `rect()` 方法的新路徑的工廠函式。每塊畫布會快取一條路徑。只修改顏色時，維持繪圖環境、矩陣物件、工廠函式與幾何參數不變，即可重複使用路徑。

在 Node.js 中另外安裝相容的畫布套件，例如執行 `pnpm add @napi-rs/canvas`，並使用該套件的路徑建構函式。2D 繪圖環境須支援 `fillRect` 和 `fillStyle`。繪製漸層需要對應的漸層方法和 `addColorStop`。繪製標誌還需要 `getImageData` 和 `putImageData`。

```js
import { createCanvas, Path2D } from '@napi-rs/canvas'
import { encode, drawCanvas } from 'qrcode-universal'

const canvas = createCanvas(1, 1)
const qr = encode('https://example.org/')
const path2D = () => new Path2D()
drawCanvas(canvas, qr, { size: 512, path2D })
drawCanvas(canvas, qr, { size: 512, path2D, dark: '#192853' })
```

<a name="section-6"></a>

## 標誌來源與載入方式

SVG 的 `logo.src` 接受網址或已解碼的像素。網址會保留為外部參照。請使用相對路徑或不含帳號密碼的 HTTPS 網址。不接受以雙斜線開頭的網址、HTTP、`data:` 和 `blob:`。PNG 與 Canvas 需要已解碼的像素。將像素傳給 SVG 時，程式會把 PNG 嵌入 SVG，方便離線使用。

在瀏覽器中，將 `mark.svg` 部署到與頁面相同的目錄。`loadLogo` 在獨立畫布上解碼圖片。`crossOrigin` 預設為 `'anonymous'`。若需要附上驗證資訊，請使用 `'use-credentials'`，並確認伺服器透過 CORS 允許該請求。呼叫 `controller.abort()` 可取消進行中的載入作業。SVG 參照外部圖片時，`logo.crossOrigin` 會設定圖片元素的對應屬性。

請從 `qrcode-universal` 匯入 `checkLogoPlacement(qr, options?)` 和 `LogoPlacementOptions` 型別。此函式會同步檢查配置框與底板，不需下載或解碼圖片。檢查通過時回傳 `void`，失敗時拋出 `QRError`。矩陣無效時錯誤碼為 `INVALID_INPUT`，配置參數無效時為 `INVALID_OPTION`，與功能模組重疊或超出邊界時為 `LOGO_OVERLAP`。

```js
import { checkLogoPlacement, encode, toPNG, toSVG } from 'qrcode-universal'
import { loadLogo } from 'qrcode-universal/browser'

const qr = encode('https://example.org/', { version: 3, ecl: 'H' })
const placement = { width: 5, padding: 1, borderRadius: 1 }
checkLogoPlacement(qr, placement)

const controller = new AbortController()
const src = await loadLogo('./mark.svg', {
  signal: controller.signal,
  crossOrigin: 'anonymous',
})
const logo = { ...placement, src }

const png = await toPNG(qr, { size: 296, logo })
const svg = toSVG(qr, { size: 296, logo, idPrefix: 'badge-42' })
```

在 Node.js 中直接提供 `LogoPixels`。原圖的 `width` 和 `height` 以**像素**為單位，須為 1 到 4096 的整數。`data` 必須是 `Uint8Array` 或 `Uint8ClampedArray`，長度正好為 `4 * width * height` 位元組。像素逐列緊密排列，使用未預乘 Alpha 的 RGBA8 格式。範例使用兩個不同顏色的像素。

```js
import { encode, toSVG } from 'qrcode-universal'

const src = {
  width: 2, height: 1,
  data: Uint8Array.of(25, 40, 83, 255, 106, 28, 125, 255),
}
const qr = encode('https://example.org/', { version: 3, ecl: 'H' })
const svg = toSVG(qr, { size: 296, logo: { src, width: 4, height: 2 } })
```

<a name="section-7"></a>

## 標誌位置與功能圖案保護

標誌的配置框以**模組**為單位。原圖在框內置中，保持原始長寬比。

| 選項 | 預設值與限制 |
| --- | --- |
| `width`, `height` | 須為正整數。只指定一邊時，另一邊採用相同值。指定的尺寸不會自動縮小。兩者均省略時，預設邊長為 `2 * Math.ceil(qr.size / 20) - 1`。版本 1 中，若省略 `x` 和 `y`、啟用底板且 `padding` 大於 0，預設邊長為 1。 |
| `x`, `y` | 相對於 QR Code 左上角的位置，不計靜區。預設置中，允許小數偏移。 |
| `excavate` | `true` 使用 `light` 繪製不透明底板，背景透明時底板為白色。`false` 直接疊加圖片，忽略留白。 |
| `padding` | 每側預設為 1，不能為負數。底板向外擴展到整數模組邊界。 |
| `borderRadius` | 預設為 0，不能為負數或超過配置框短邊的一半。 |

配置框與底板必須完全位於 QR Code 內，並避開所有功能模組，包括淺色模組。版本 7 的中央有校正圖案，即使標誌只有一個模組，置中時也會重疊。請移動或移除標誌。使用品牌標誌時，建議先設定 `ecl: 'H'`，再依實際顯示或列印尺寸掃描驗證。

<a name="section-8"></a>

## 常見錯誤

檢查 `QRError.code`。SVG 和 Canvas 會同步拋出錯誤。在 `try` 區塊內用 `await` 等待 `loadLogo` 和 `toPNG`。使用串流輸出時，應將整個迭代迴圈放進 `try` 區塊。

| 錯誤碼 | 檢查與處理方式 |
| --- | --- |
| `INVALID_INPUT` | 傳入 `encode()` 回傳的矩陣。 |
| `INVALID_OPTION` | 檢查顏色格式、對比度、靜區、像素比、壓縮方式和標誌資料。 |
| `INVALID_SIZE` | 增大輸出尺寸。若緩衝區邊長超過 4096，則降低像素比。 |
| `SVG_ID_REQUIRED` | 提供穩定且唯一的 `idPrefix`。 |
| `LOGO_LOAD_FAILED` | 檢查瀏覽器 API、圖片網址、CORS 和請求是否已取消。 |
| `LOGO_OVERLAP` | 讓標誌避開保留圖案或縮小其佔用區域。 |
| `CANVAS_UNAVAILABLE` | 檢查 2D 繪圖環境是否支援目前樣式所需的操作。 |
| `PNG_ENCODE_FAILED` | 捨棄不完整的資料，必要時改用 `compression: 'store'` 重試。 |

---

[← 編碼與矩陣](encoding.md) · [文件首頁](../README.zh-TW.md) · [元件與伺服器端渲染 →](components.md)
