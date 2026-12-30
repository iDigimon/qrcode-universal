# qrcode-universal · 使用指南

[English](README.md) · [简体中文](README.zh-CN.md) · **繁體中文** · [日本語](README.ja.md) · [Français](README.fr.md) · [Español](README.es.md)

這套 QR Code 產生器可在瀏覽器和 Node.js 中使用。只需編碼一次，就能用同一份矩陣產生 SVG 和 PNG、繪製到 Canvas，或直接傳給 Vue 2、Vue 3 和 React 元件。支援 UTF-8 文字、二進位資料、Model 2 的全部 40 個版本、4 種錯誤更正等級和 8 種遮罩。使用原生 JavaScript 時，執行階段無須載入第三方套件。

[預設頁面](https://idigimon.github.io/qrcode-universal/)會依瀏覽器的語言偏好選擇介面語言，找不到支援的語言時會使用英文。瀏覽器會記住你手動選擇的語言，選擇「自動」即可恢復瀏覽器的設定。

[互動範例](https://idigimon.github.io/qrcode-universal/?lang=zh-TW)

| 目標 | 指南 |
| --- | --- |
| 執行第一個範例、匯出票券、使用一般指令碼或 TypeScript | [瀏覽器與 Node.js](zh-TW/recipes.md) |
| 選擇模式、判斷容量、讀取模組 | [編碼與矩陣](zh-TW/encoding.md) |
| 設定尺寸、PNG 串流、漸層、標誌與 Path2D | [繪製與樣式](zh-TW/rendering.md) |
| 整合 Vue 2、Vue 3、React，處理 SSR 預覽與水合 | [元件與伺服器端渲染](zh-TW/components.md) |
| 批次產生、限制佇列、取消工作 | [Web Worker](zh-TW/workers.md) |
| 排除錯誤、解決無法掃描的問題 | [錯誤與疑難排解](zh-TW/troubleshooting.md) |

## 安裝

```sh
pnpm add qrcode-universal
```

套件支援 **Node.js 16.0.0 以上版本**，可使用 ESM 或 CommonJS。在 Node.js 16 產生 PNG 時，會自動以純 JavaScript 寫入未壓縮的區塊，檔案可能比使用原生壓縮功能時更大。

## 從原始碼執行

開發環境建議使用 Node.js 24 和 pnpm 12。儲存庫中的 `packageManager` 和 `pnpm-lock.yaml` 指定了開發工具和相依套件的版本。

```sh
pnpm install --frozen-lockfile
pnpm example:browser
```

開啟 Vite 顯示的網址，就能調整漸層、標誌（Logo）和錯誤更正等級，切換三種預覽格式並下載圖片。

啟用中央標誌後，可輸入圖片的相對路徑或 HTTPS 網址，以 QR Code 的模組為單位設定寬度、高度、圓角半徑和留白。關閉底板後，留白也會停用。跨來源模式預設為 `anonymous`。載入跨來源圖片時，圖片伺服器須透過 CORS 允許該請求。

執行 `pnpm example:node` 會在 `examples/output/` 產生 SVG、一般 PNG 和以串流寫入的 PNG。若要在另一個專案試用本機版本，請先執行 `pnpm pack` 建置並封裝套件，接著在該專案執行 `pnpm add /path/to/qrcode-universal-0.2.0.tgz`，無須先發布至套件登錄站。

## 一份矩陣，三種輸出

```js
import { encode, toSVG, toPNG, drawCanvas } from 'qrcode-universal'

const qr = encode('https://example.org/', { ecl: 'H' })
const svg = toSVG(qr, { size: 296 })
const png = await toPNG(qr, { size: 592 })  // Uint8Array

// Use a dedicated canvas. Resizing its backing store clears its contents.
const canvas = document.querySelector('canvas')
canvas.style.width = canvas.style.height = '296px'
drawCanvas(canvas, qr, { size: 296, pixelRatio: window.devicePixelRatio })
```

在 Node.js 中可直接寫入檔案，無須使用 DOM 或原生繪圖函式庫。

```js
import { writeFile } from 'node:fs/promises'
import { encode } from 'qrcode-universal/core'
import { toPNG } from 'qrcode-universal/png'

const matrix = encode('你好，世界！🚀')
await writeFile('hello.png', await toPNG(matrix))
```

使用 CommonJS 時，可寫成 `const { encode, toSVG } = require('qrcode-universal')`。若未使用建置工具，請將套件中的 `dist/qrcode-universal.iife.js` 複製到網頁所在的目錄，以 `<script src="./qrcode-universal.iife.js"></script>` 載入後，即可透過全域變數 `QRCodeUniversal` 呼叫各項 API。

## 匯入路徑

所有路徑都屬於同一個套件，支援 ESM、CommonJS 和 TypeScript。主入口不會載入前端框架，應用程式只需安裝實際使用的 Vue 或 React。

| 路徑 | 主要匯出項目 |
| --- | --- |
| `qrcode-universal` | `encode`、`toSVG`、`toPNG`、`drawCanvas`、`checkLogoPlacement`、`LogoPlacementOptions`、`QRError` 和共用型別 |
| `qrcode-universal/core` | `encode`、`QRError` 和編碼相關型別 |
| `qrcode-universal/advanced` | `encodeOptimized` 自動混合多種模式分段編碼，`encodeKanji` 指定使用 QR 漢字模式 |
| `qrcode-universal/svg` | `toSVG`、`getSVGParts` |
| `qrcode-universal/png` | `toPNG`、`toPNGStream` |
| `qrcode-universal/canvas` | `drawCanvas` |
| `qrcode-universal/browser` | `loadLogo` |
| `qrcode-universal/worker` | `createQRWorker`、`installQRWorker` |
| `qrcode-universal/vue2` | 適用於 Vue 2.7.16 的 `QRCodeSVG`、`QRCodeCanvas` |
| `qrcode-universal/vue3`、`qrcode-universal/vue` | 適用於 Vue 3.2 以上版本的同名元件，兩個路徑指向同一個模組 |
| `qrcode-universal/react` | 適用於 React 18、19 的同名元件 |

### 元件

```vue
<script setup>
import { QRCodeSVG } from 'qrcode-universal/vue3'
</script>

<template>
  <QRCodeSVG value="https://example.org/" ecl="H" :size="296" label="活動報名" />
</template>
```

```jsx
import { QRCodeCanvas } from 'qrcode-universal/react'

export function Ticket({ url }) {
  return <QRCodeCanvas value={url} size={296} ssr="svg" label="活動報名" />
}
```

使用 Vue 2 時，請從 `qrcode-universal/vue2` 匯入元件，並在父元件的 `components` 選項中進行區域註冊。三種框架都接受文字、位元組陣列或已編碼的矩陣。傳入矩陣時，請省略編碼選項。

伺服器端渲染（SSR）建議優先使用 SVG。Canvas 預設只在用戶端繪製。設定 `ssr="svg"` 後，網頁初次載入時會先顯示可掃描的 SVG，直到 Canvas 完成繪製。

`QRCodeSVG` 在伺服器端輸出中保留外部標誌網址，掛載時再次檢查，以偵測水合前的載入失敗。變更樣式時，Canvas 會沿用進行中的請求或已載入的圖片，不會重試失敗的請求。若要重試，請變更 `src` 或 `crossOrigin`、移除後重新加入標誌，或重新掛載元件。在 React 和 Vue 3 TSX 中用 `onLogoError` 處理錯誤，在 Vue 範本中監聽 `logo-error`。

### 樣式與標誌

```js
import { checkLogoPlacement, encode, toSVG, toPNG } from 'qrcode-universal'
import { loadLogo } from 'qrcode-universal/browser'

const qr = encode('https://example.org/', { ecl: 'H' })
const placement = { width: 5, borderRadius: 1 }
checkLogoPlacement(qr, placement)
const options = {
  size: 296,
  gradient: { type: 'radial', startColor: '#005948', endColor: '#0c2456' },
  logo: { ...placement, src: await loadLogo('/mark.svg') }
}
const svg = toSVG(qr, { ...options, idPrefix: 'ticket-42' })
const png = await toPNG(qr, options)
```

SVG 使用漸層或圓角裁切時，請指定在頁面內不重複、重新渲染時也不會改變的 `idPrefix`。SVG 和框架元件可使用同站相對路徑或 HTTPS 圖片網址。若要匯出可離線使用的獨立圖片，請傳入已解碼的 RGBA8 像素資料，格式為 `{ width, height, data }`。在 Node.js 中，應用程式須自行提供像素資料，函式庫不會自動連線下載圖片。

載入圖片前，可用 `checkLogoPlacement` 以模組為單位檢查標誌和底板的位置。底板四周預設各留 1 個模組。版本 1 省略 `x` 和 `y` 時，若底板有留白，置中的標誌預設大小為 1 × 1 個模組。指定的尺寸不會自動縮小。若與保留區域重疊，會拋出 `LOGO_OVERLAP` 錯誤。版本 7 的中心有校正圖案，請移動或移除標誌。建議使用 H 級錯誤更正，讓漸層兩端的顏色都與背景保持足夠的對比，並以實際裝置測試掃描結果。

### 編碼與渲染選項

- `encode` 預設使用 `ecl: 'M'`，依內容選擇數字、英數字或位元組模式，以單一區段編碼。編碼器會選擇足以容納資料的最小版本，並比較所有遮罩。可自行指定 `version`（1～40）和 `mask`（0～7）。含非 ASCII 字元的文字使用 UTF-8 和 ECI 26，原始位元組則直接編碼。
- `encodeOptimized` 使用動態規劃決定分段方式。對於 `①` 等 Shift_JIS 擴充字元和 `～` 等對應不一致的符號，會使用 UTF-8。設定 `kanji: false` 可停用漢字模式，保留數字和英數分段最佳化。若執行環境不支援 Shift_JIS，會自動略過漢字模式，此時呼叫 `encodeKanji` 會回報錯誤。
- `size` 預設為 256 像素，包含四周留白的靜區。`margin` 至少為 4 個模組。圖片邊長上限為 4096 像素。預設為黑色前景和白色背景。`dark` 和 `light` 使用六位十六進位 RGB 色碼，`light` 也接受 `transparent`。
- `toPNG` 一律回傳 Promise。預設使用系統壓縮功能，若環境不支援，則改用純 JavaScript。設定 `compression: 'store'` 可強制使用未壓縮的區塊。`toPNGStream` 回傳的非同步迭代器可直接傳給 Node.js 的 `pipeline`。
- `toPNG` 在呼叫時讀取標誌像素，`toPNGStream` 在首次呼叫 `next()` 時讀取。之後即可重複使用原始像素資料。
- `drawCanvas` 的 `pixelRatio` 預設為 1。框架元件掛載後，預設會讀取裝置的像素比。`path2D` 預設自動偵測，可設為 `'off'` 關閉，或傳入能回傳相容路徑物件的工廠函式。在 Node.js 中繪圖時，請提供相容的 2D Canvas。
- 可透過 `QRError.code` 判斷編碼和渲染錯誤的原因。超過容量時為 `DATA_TOO_LONG`，繪圖空間不足時為 `INVALID_SIZE`，缺少 SVG 參照所需的 ID 前綴時為 `SVG_ID_REQUIRED`。非同步錯誤會透過 Promise 或迭代器回報。

### 混合分段與串流輸出 PNG

若內容包含長串數字和其他文字，可從 `/advanced` 匯入進階編碼器，減少編碼所需的空間。以下字串若以單一位元組區段編碼，需要使用版本 2。自動分為數字、位元組、數字三個區段後，版本 1 就能容納。兩種方式都使用預設的 M 級錯誤更正。

```js
import { createWriteStream } from 'node:fs'
import { pipeline } from 'node:stream/promises'
import { encodeOptimized } from 'qrcode-universal/advanced'
import { toPNGStream } from 'qrcode-universal/png'

const qr = encodeOptimized('01234567890x01234567890')
await pipeline(toPNGStream(qr, { size: 580 }), createWriteStream('ticket.png'))
```

在瀏覽器中批次產生 QR Code 時，可使用 `qrcode-universal/worker`。請在獨立的 Worker 檔案中執行 `installQRWorker(self)`，再由主執行緒將 Worker 執行個體傳給 `createQRWorker`。呼叫 `client.generate({ value, format: 'png' }, signal)` 可取得 PNG 位元組，選擇 `'svg'` 則可取得字串。完成後呼叫 `client.close()` 結束執行緒。

`generate` 只會複製輸入資料和標誌像素檢視範圍內的位元組，也支援以 `SharedArrayBuffer` 為基礎的檢視。呼叫期間請暫停並行寫入。

## 原始碼範例與驗證

儲存庫的 `examples/` 包含建置後可直接開啟的 `vanilla.html`、互動頁面、Node.js 檔案輸出、Web Worker 佇列、React JSX，以及 Vue 2 和 Vue 3 的單檔元件。

```sh
pnpm typecheck
pnpm test
pnpm test:coverage
pnpm exec playwright install chromium firefox webkit
pnpm test:browser
pnpm test:pack
pnpm bench
```

`pnpm test:coverage` 會產生 Node.js 測試覆蓋率報告 `coverage/lcov.info`。

瀏覽器測試涵蓋互動頁面、IIFE、Worker，以及三種框架在 SSR 後的水合（hydration）和更新後的掃描驗證。

安裝測試會在 6 個暫存專案中安裝同一份套件壓縮檔，需要連線至套件登錄站。執行 `pnpm test:pack --browser` 還會在 Chromium 中驗證 React 18 和 Vue 3.2 的 SSR、水合及更新。使用 `pnpm test:pack --keep` 可將驗證通過的壓縮檔保留在 `artifacts/`。

## 授權

本專案採用 MIT 授權。編碼器以 Project Nayuki 的 [QR Code generator v1.8.0](https://github.com/nayuki/QR-Code-generator/tree/v1.8.0/typescript-javascript) 為基礎。原始授權條款位於 `src/core/vendor/LICENSE`，建置後會隨套件提供於 `dist/LICENSE.nayuki`。
