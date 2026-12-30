# 瀏覽器與 Node.js 實作

[文件首頁](../README.zh-TW.md) · [互動範例](https://idigimon.github.io/qrcode-universal/?lang=zh-TW)

[English](../en/recipes.md) · [简体中文](../zh-CN/recipes.md) · **繁體中文** · [日本語](../ja/recipes.md) · [Français](../fr/recipes.md) · [Español](../es/recipes.md)

**本章目錄**

- [1. 安裝套件](#section-1)
- [2. 將票券匯出為 SVG 與 PNG](#section-2)
- [3. 用一般 HTML 頁面顯示 QR Code](#section-3)
- [4. 瀏覽器應用程式中的預覽與下載](#section-4)
- [5. TypeScript](#section-5)

以下以電子票券網址為例。第一個範例用同一份矩陣寫出兩個檔案，後續範例彼此獨立，可以直接選擇適合你環境的段落。

<a name="section-1"></a>

## 1. 安裝套件

```sh
pnpm add qrcode-universal
```

使用 npm 的專案可執行 `npm install qrcode-universal`。單一套件包含所有子路徑。純 JavaScript 使用者無須安裝 React、Vue 或原生圖形函式庫。套件支援 Node.js 16.0.0 以上版本，建置原始碼需要較新的工具鏈。

**測試本機套件**。在儲存庫中使用 Node.js 24，依序執行 `pnpm install --frozen-lockfile` 和 `pnpm pack`。在另一個應用程式中執行 `pnpm add /absolute/path/to/qrcode-universal-1.0.0.tgz`，將路徑換成打包指令輸出的實際位置。

<a name="section-2"></a>

## 2. 將票券匯出為 SVG 與 PNG

存成 `ticket.mjs`，在可寫入的目錄執行 `node ticket.mjs`。即使專案使用 CommonJS，副檔名 `.mjs` 也會啟用 ESM。

```js
import { writeFile } from 'node:fs/promises'
import { encode, toSVG, toPNG } from 'qrcode-universal'

const qr = encode('https://example.org/t/42', { ecl: 'H' })
const style = {
  size: (qr.size + 8) * 8,
  gradient: { type: 'linear', startColor: '#183c34', endColor: '#23598b' },
}

await writeFile('ticket.svg', toSVG(qr, { ...style, idPrefix: 'ticket-42' }))
await writeFile('ticket.png', await toPNG(qr, style))
console.log(qr.version, qr.size, qr.mode, style.size)
```

**預期輸出** · `3 29 byte 296`。矩陣寬 29 個模組，左右各加 4 個模組的留白，共 37 格。每格 8 像素，成圖為 296 × 296。掃描兩張圖都應得到 `https://example.org/t/42`。編碼時不會連線至該網址。

![ticket.png](../assets/ticket.png)

### CommonJS

存成 `ticket.cjs`，執行 `node ticket.cjs`。`require` 使用相同的公開路徑。兩種模組格式都以非同步方式產生 PNG。

```js
const { encode } = require('qrcode-universal/core')
const { toPNG } = require('qrcode-universal/png')
const { writeFile } = require('node:fs/promises')

toPNG(encode('TICKET-42'))
  .then(bytes => writeFile('ticket-42.png', bytes))
  .catch(error => {
    console.error(error)
    process.exitCode = 1
  })
```

<a name="section-3"></a>

## 3. 用一般 HTML 頁面顯示 QR Code

將 `node_modules/qrcode-universal/dist/qrcode-universal.iife.js` 複製到 `index.html` 所在目錄，直接開啟下列頁面。一般指令碼會建立全域變數 `QRCodeUniversal`，包含主入口函式與 `loadLogo`。進階編碼、串流輸出、Worker 與元件請透過模組匯入。

```html
<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>Ticket 42</title>
<canvas role="img" aria-label="Ticket 42"></canvas>
<script src="./qrcode-universal.iife.js"></script>
<script>
  const { encode, drawCanvas } = QRCodeUniversal
  const canvas = document.querySelector('canvas')
  const qr = encode('https://example.org/t/42', { ecl: 'H' })
  canvas.style.width = canvas.style.height = '296px'
  drawCanvas(canvas, qr, { size: 296, pixelRatio: Math.min(devicePixelRatio, 3) })
</script>
</html>
```

<a name="section-4"></a>

## 4. 瀏覽器應用程式中的預覽與下載

請使用 Vite 等打包工具解析套件名稱。296 像素預覽與 592 像素下載共用一份矩陣。檔案由 `toPNG` 產生，CSS 與裝置像素比不會影響匯出尺寸。

`index.html`

```html
<canvas id="preview" role="img" aria-label="Ticket 42"></canvas>
<button id="save" type="button">Download PNG</button>
<output id="status" aria-live="polite"></output>
<script type="module" src="./main.js"></script>
```

`main.js`

```js
import { encode, drawCanvas, toPNG } from 'qrcode-universal'

const qr = encode('https://example.org/t/42', { ecl: 'H' })
const save = document.querySelector('#save')
const status = document.querySelector('#status')
drawCanvas(document.querySelector('#preview'), qr, { size: 296 })

save.onclick = async () => {
  save.disabled = true
  status.textContent = ''
  try {
    const bytes = await toPNG(qr, { size: 592 })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }))
    link.download = 'ticket.png'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  } catch (error) {
    status.textContent = error.message
  } finally {
    save.disabled = false
  }
}
```

<a name="section-5"></a>

## 5. TypeScript

套件內含型別宣告。Node.js 專案將 `module` 與 `moduleResolution` 設為 `NodeNext`。使用打包工具的應用程式可設為 `module: "ESNext"` 與 `moduleResolution: "Bundler"`。使用 `import type` 匯入型別。主入口與下例均無須 `lib.dom`。

```ts
import { encode, toPNG } from 'qrcode-universal'
import type { EncodeOptions, Input, PNGBytes, QRMatrix } from 'qrcode-universal'

export async function makeTicket(value: Input, options: EncodeOptions = {}): Promise<PNGBytes> {
  const qr: QRMatrix = encode(value, options)
  return toPNG(qr, { size: (qr.size + 8) * 6 })
}
```

瀏覽器應用程式需要 DOM 型別。專用 Worker 入口請另外使用 `WebWorker` 型別編譯。Node.js 的 `Buffer` 已是 `Uint8Array`，直接傳入檢視即可保留位移與長度。

---

[文件首頁](../README.zh-TW.md) · [編碼與矩陣 →](encoding.md)
