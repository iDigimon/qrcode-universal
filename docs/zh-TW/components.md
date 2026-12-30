# Vue 與 React 元件

[文件首頁](../README.zh-TW.md) · [互動範例](https://idigimon.github.io/qrcode-universal/?lang=zh-TW)

[English](../en/components.md) · [简体中文](../zh-CN/components.md) · **繁體中文** · [日本語](../ja/components.md) · [Français](../fr/components.md) · [Español](../es/components.md)

**本章目錄**

- [安裝與選擇匯入路徑](#section-1)
- [在 Vue 2 中區域註冊元件](#section-2)
- [在 Vue 3 中顯示 SVG 預覽](#section-3)
- [在 React 中重複使用矩陣](#section-4)
- [共用屬性與型別](#section-5)
- [Canvas 專用屬性](#section-6)
- [共用矩陣與更新輸入](#section-7)
- [標誌載入與非同步錯誤](#section-8)
- [伺服器端渲染與水合](#section-9)
- [無障礙設計與疑難排解](#section-10)

若要在 JavaScript 載入前就顯示 QR Code，請搭配伺服器端渲染使用 `QRCodeSVG` 產生行內 SVG。若希望瀏覽器在資料或樣式變更時重繪點陣圖，可使用 `QRCodeCanvas`。兩者接受相同的輸入和樣式選項。

<a name="section-1"></a>

## 安裝與選擇匯入路徑

請在已使用下列任一框架的應用程式中安裝套件。

```sh
pnpm add qrcode-universal
```

| 框架 | 對等相依套件版本 | 匯入路徑 |
| --- | --- | --- |
| Vue 2 | `^2.7.16` | `qrcode-universal/vue2` |
| Vue 3 | `^3.2.0` | `qrcode-universal/vue3` / `qrcode-universal/vue` |
| React | `^18.0.0` / `^19.0.0` | `qrcode-universal/react` |

兩個元件都採用具名匯出。Vue 和 React 是選用的對等相依套件，主入口不會載入這兩個框架。使用 Vue 2 時請選擇 `/vue2`。Vue 3 的兩個路徑指向同一個模組。React 網頁範例還需搭配版本相符的 `react-dom`。

<a name="section-2"></a>

## 在 Vue 2 中區域註冊元件

在 Vue 2.7.16 的單檔元件中，以 `components` 註冊匯入的元件。使用 `:size` 綁定數值。直接寫成 `size="296"` 會傳入字串。

```vue
<template>
  <section>
    <QRCodeSVG :value="url" :size="296" ecl="H" label="Event registration" />
    <a :href="url">Register for the event</a>
  </section>
</template>

<script>
import { QRCodeSVG } from 'qrcode-universal/vue2'

export default {
  components: { QRCodeSVG },
  props: { url: { type: String, default: 'https://example.org/' } },
}
</script>
```

<a name="section-3"></a>

## 在 Vue 3 中顯示 SVG 預覽

請在網站的 `/mark.svg` 路徑提供一張小圖，供 Vue 3 和 React 範例使用。Vue 範本中的 `:id-prefix`、`:pixel-ratio` 和 `:path2-d` 分別對應 JavaScript 的駝峰式屬性名稱。同一頁多次使用這個範例時，請為各個實例指定不同的前綴。

```vue
<script setup>
import { ref } from 'vue'
import { QRCodeCanvas } from 'qrcode-universal/vue3'

defineProps({ idPrefix: { type: String, default: 'checkout-qr' } })
const logo = ref({ src: '/mark.svg', width: 3, borderRadius: 1 })
const gradient = { type: 'linear', startColor: '#153057', endColor: '#005948' }
</script>

<template>
  <QRCodeCanvas
    value="https://example.org/" ecl="H" :size="296" ssr="svg"
    :id-prefix="idPrefix" :gradient="gradient" :logo="logo"
    label="Open checkout" @logo-error="logo = undefined"
  />
</template>
```

<a name="section-4"></a>

## 在 React 中重複使用矩陣

在支援 JSX 的專案中將範例儲存為 `Ticket.jsx`。`useId()` 提供 SVG 前綴，`useMemo` 則讓元件在標誌變更時沿用原本的矩陣。若框架採用 React 伺服器元件，請在用戶端元件內建立矩陣。

```jsx
'use client'

import React, { useId, useMemo, useState } from 'react'
import { encode } from 'qrcode-universal'
import { QRCodeCanvas } from 'qrcode-universal/react'

export default function Ticket({ url = 'https://example.org/' }) {
  const id = useId()
  const qr = useMemo(() => encode(url, { ecl: 'H' }), [url])
  const [logo, setLogo] = useState({ src: '/mark.svg', width: 3, borderRadius: 1 })

  return (
    <QRCodeCanvas
      value={qr} size={296} ssr="svg" idPrefix={id}
      logo={logo} label="Open ticket" onLogoError={() => setLogo(undefined)}
    />
  )
}
```

<a name="section-5"></a>

## 共用屬性與型別

每個框架的入口都會匯出 `QRCodeSVGProps` 和 `QRCodeCanvasProps`。請從元件的匯入路徑匯入對應的屬性型別，並從套件的主入口匯入共用的資料型別。

```ts
import type { QRCodeSVGProps, QRCodeCanvasProps } from 'qrcode-universal/react'
import type { QRMatrix, Gradient, LogoOptions, LogoPixels, QRError } from 'qrcode-universal'
```

| 屬性 | 型別 | 說明 |
| --- | --- | --- |
| `value` | `string`, `Uint8Array`, `QRMatrix` | 必填。可傳入非空字串、非空的位元組陣列或已編碼的矩陣。 |
| `ecl` | `Ecl` | `L`、`M`（預設）、`Q` 或 `H`。加入標誌時建議先試用 `H`。 |
| `version` | `number` | 1 到 40 的整數。省略時會選擇足以容納資料的最小版本。 |
| `mode` | `'auto'`, `Mode` | `auto`（預設）、`numeric`、`alphanumeric` 或 `byte`。位元組陣列僅支援 `auto` 或 `byte`。 |
| `mask` | `'auto'`, `Mask` | `auto`（預設）會比較所有遮罩。指定 0 到 7 的整數可固定使用某個遮罩。 |
| `size` | `number` | 含靜區的邊長，單位為 CSS 像素。請指定 1 到 4096 的整數，預設為 256。 |
| `margin` | `number` | 每側靜區的模組數。須為整數，預設值和最小值皆為 4。 |
| `dark`, `light` | `Color` | 六位十六進位 RGB 色碼，預設分別為 `#000000` 和 `#ffffff`。`light` 也接受 `transparent`。 |
| `gradient` | `Gradient` | 取代前景色。將 `type` 設為 `linear` 或 `radial`，並提供 `startColor` 和 `endColor`。 |
| `logo` | `LogoOptions<LogoPixels \| string>` | 選填的圖片和版面設定，詳見下方的標誌說明。 |
| `idPrefix` | `string` | SVG 參照使用的前綴，須保持穩定且在同一頁內不能重複。SVG 使用漸層或圓角裁切時必填，包含 Canvas 的 SVG 預覽。 |
| `label` | `string` | 無障礙名稱。省略或傳入空字串時，會使用 `QR code`。 |

<a name="section-6"></a>

## Canvas 專用屬性

| 屬性 | 型別 | 說明 |
| --- | --- | --- |
| `ssr` | `'placeholder' \| 'svg'` | `placeholder`（預設）只預留空間。`svg` 會在首次繪製完成前顯示可掃描的預覽。 |
| `pixelRatio` | `number` | 大於零的有限數值。預設在繪製時讀取瀏覽器的裝置像素比，無法取得時使用 1。 |
| `path2D` | `'auto' \| 'off' \| (() => RectPath)` | `auto`（預設）會自動偵測 Path2D。`off` 會將連續的模組繪製成矩形。若提供工廠函式，每次都須回傳新的相容路徑物件，並實作 `rect(x, y, width, height)`。 |

Canvas 的實際像素寬度為 `Math.round(size * pixelRatio)`，至少須容納 `qr.size + 2 * margin` 個模組，且不能超過 4096 像素。以寬度 296 CSS 像素、像素比為 2 的元件為例，點陣圖的寬度為 592 像素。請維持自訂路徑工廠的參照不變，讓元件在只改顏色時能重複使用原有路徑。

<a name="section-7"></a>

## 共用矩陣與更新輸入

同一份 `QRMatrix` 可以傳給多個元件和繪圖函式。傳入矩陣時請省略 `version`、`ecl`、`mode` 和 `mask`。即使設定值與矩陣相符，仍會觸發 `INVALID_OPTION`。若需要混合分段或漢字模式，請先使用 `/advanced` 編碼。

```js
import { encodeOptimized } from 'qrcode-universal/advanced'
import { toPNG } from 'qrcode-universal/png'

const qr = encodeOptimized('01234567890x01234567890', { ecl: 'H' })
const png = await toPNG(qr, { size: 592 })
```

在 Vue 中以 `:value="qr"` 綁定矩陣，在 JSX 中則使用 `value={qr}`。資料或編碼選項變更時再重新計算矩陣。更新位元組陣列或巢狀樣式物件時，請以新物件取代原本的物件。使用 Vue 的計算屬性或 React 的 `useMemo` 可避免只變更顏色時再次編碼。

<a name="section-8"></a>

## 標誌載入與非同步錯誤

`logo.src` 接受相對路徑、HTTPS 網址或已解碼的 `LogoPixels`。像素資料的 `width` 和 `height` 皆為 1 到 4096 像素。`data` 是以 `Uint8Array` 或 `Uint8ClampedArray` 儲存的 RGBA8 資料，逐列緊密排列，色彩值未預乘 Alpha。以下版面選項以 QR Code 的模組為單位。

- `width` 和 `height` 皆須為正整數。若只指定其中一項，另一項會採用相同的值。預設會依 QR Code 大小選擇正方形區域。`x` 和 `y` 指定左上角在矩陣內的座標，預設置中。
- `excavate` 預設為 `true`，會加上底板，每側的 `padding` 預設為 1。`borderRadius` 預設為 0，最大值為短邊長度的一半。
- `crossOrigin` 接受 `anonymous` 或 `use-credentials`。Canvas 預設使用 `anonymous`。載入跨來源圖片時，圖片伺服器須允許跨來源讀取像素。

`QRCodeSVG` 將像素資料內嵌為 PNG。若提供圖片網址，伺服器端渲染時也會輸出 `<image>`。元件掛載時會重新檢查初始網址，以便處理水合前發生的載入錯誤。載入失敗時會移除標誌、底板和裁切路徑。變更 `src` 或 `crossOrigin` 即可重試。

Canvas 等待圖片載入時會先繪製完整的 QR Code。`src` 和 `crossOrigin` 不變時，元件會重複使用進行中的請求或已解碼的像素，並套用最新樣式。載入失敗時仍會顯示 QR Code，變更樣式不會觸發重試。若要重試，可以變更圖片網址或跨來源模式、移除再加回標誌，或重新掛載元件。變更網址或卸載元件會取消進行中的請求。

Vue 範本使用 `@logo-error="handleError"`，React 和 Vue 3 TSX 使用 `onLogoError={handleError}`。處理函式會收到 `QRError`，錯誤碼通常為 `LOGO_LOAD_FAILED`。同步驗證錯誤由框架的一般錯誤處理機制接手。若出現 `LOGO_OVERLAP`，請移動、縮小或移除標誌和底板，避開保留區域。

<a name="section-9"></a>

## 伺服器端渲染與水合

`QRCodeSVG` 在伺服器端產生原生 SVG 節點。Canvas 預設只輸出指定尺寸的空白畫布，掛載後才編碼。若父元件已預先建立矩陣，仍須付出這部分的編碼成本。設定 `ssr="svg"` 後，容器內起初會有一個可見的 SVG 和一個隱藏的 Canvas。用戶端首次繪製完成後便會取代預覽，即使標誌仍在載入也一樣。

伺服器端與用戶端首次渲染時，輸入、尺寸、選項、元件順序和 ID 必須一致。避免使用時間戳記或隨機數字作為前綴。兩端之間請傳遞可序列化的資料，再各自建立矩陣，因為 JSON 無法保留 `QRMatrix.get` 方法。以上面的 React 元件為例，在伺服器端入口執行以下渲染程式碼。

```jsx
import React from 'react'
import { renderToString } from 'react-dom/server'
import Ticket from './Ticket.jsx'

const html = renderToString(<Ticket />, { identifierPrefix: 'event-' })
// Insert html into <div id="ticket"></div> in the server response.
```

在瀏覽器的入口對同一元素進行水合（hydration）。若同一頁有多個 React 根節點，請分別指定不同的 `identifierPrefix`，並確保每個根節點的前綴在伺服器端與用戶端一致。

```jsx
import React from 'react'
import { hydrateRoot } from 'react-dom/client'
import Ticket from './Ticket.jsx'

hydrateRoot(document.getElementById('ticket'), <Ticket />, {
  identifierPrefix: 'event-',
})
```

Vue 3 在兩端都呼叫 `createSSRApp`，伺服器端使用 `renderToString`，用戶端呼叫 `app.mount(host)`。Vue 2 請確認 `vue-server-renderer` 與 Vue 的版本相符，並掛載到伺服器渲染的根元素。請由父元件提供穩定的 `idPrefix`，例如將項目 ID 和頁面上的顯示位置組合起來。

<a name="section-10"></a>

## 無障礙設計與疑難排解

- 圖片具有 `role="img"` 和 `aria-label`。請以 `label` 描述操作目的，並提供文字連結或其他等效操作。避免在標籤中填入敏感資料。任何能掃描 QR Code 的人都能讀取其內容。
- `SVG_ID_REQUIRED` 表示漸層或裁切路徑缺少有效的前綴。若不同圖片使用重複的前綴，可能會誤用同一份 SVG 定義。
- 遇到 `INVALID_SIZE` 時，請檢查靜區、矩陣大小和裝置像素比。遇到 `DATA_TOO_LONG` 時，請縮短輸入或取消固定版本的設定。請用實際裝置掃描套用最終配色和標誌的 QR Code。

---

[← 繪製與樣式](rendering.md) · [文件首頁](../README.zh-TW.md) · [Web Worker →](workers.md)
