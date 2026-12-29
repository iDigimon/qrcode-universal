# 浏览器与 Node.js 实战

[文档首页](../README.zh-CN.md) · [在线示例](https://idigimon.github.io/qrcode-universal/?lang=zh-CN)

[English](../en/recipes.md) · **简体中文** · [繁體中文](../zh-TW/recipes.md) · [日本語](../ja/recipes.md) · [Français](../fr/recipes.md) · [Español](../es/recipes.md)

**本章目录**

- [1. 安装包](#section-1)
- [2. 导出票券的 SVG 和 PNG](#section-2)
- [3. 用普通 HTML 页面显示二维码](#section-3)
- [4. 浏览器应用中的预览与下载](#section-4)
- [5. TypeScript](#section-5)

从一张电子票的网址开始。第一个示例用同一份矩阵写出两个文件。后面的示例相互独立，可直接阅读与你的环境对应的部分。

<a name="section-1"></a>

## 1. 安装包

```sh
pnpm add qrcode-universal
```

使用 npm 的项目可执行 `npm install qrcode-universal`。一个包包含全部子路径。原生 JavaScript 无需安装 React、Vue 或原生图形库。安装包支持 Node.js 16.0.0 及以上版本，构建仓库源码时要使用较新的工具链。

**测试本地源码包**。在仓库中使用 Node.js 24，依次执行 `pnpm install --frozen-lockfile` 和 `pnpm pack`。在另一个应用中执行 `pnpm add /absolute/path/to/qrcode-universal-0.1.0.tgz`，将路径替换为打包命令输出的实际路径。

<a name="section-2"></a>

## 2. 导出票券的 SVG 和 PNG

保存为 `ticket.mjs`，在可写目录下执行 `node ticket.mjs`。即使项目使用 CommonJS，扩展名 `.mjs` 也会启用 ESM。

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

**预期输出** · `3 29 byte 296`。29 个模块加上两侧各 4 个模块的静区，共 37 格。每格 8 像素，成图为 296 × 296。两张图扫码都应得到 `https://example.org/t/42`。编码网址时不会访问它。

![ticket.png](../assets/ticket.png)

### CommonJS

保存为 `ticket.cjs`，执行 `node ticket.cjs`。`require` 使用相同的公开路径。两种模块格式的 PNG 生成都是异步的。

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

## 3. 用普通 HTML 页面显示二维码

将 `node_modules/qrcode-universal/dist/qrcode-universal.iife.js` 复制到 `index.html` 同级目录，直接打开下面的页面。普通脚本提供全局变量 `QRCodeUniversal`，包含主入口函数和 `loadLogo`。高级编码、流式输出、Worker 和组件需要通过模块导入。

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

## 4. 浏览器应用中的预览与下载

使用 Vite 等打包工具解析包名。296 像素预览和 592 像素下载共用一个矩阵。文件由 `toPNG` 生成，CSS 和设备像素比不会改变导出尺寸。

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

类型声明随包提供。Node.js 项目将 `module` 和 `moduleResolution` 设为 `NodeNext`。打包应用可用 `module: "ESNext"` 与 `moduleResolution: "Bundler"`。用 `import type` 导入类型。主入口和下例都不依赖 `lib.dom`。

```ts
import { encode, toPNG } from 'qrcode-universal'
import type { EncodeOptions, Input, PNGBytes, QRMatrix } from 'qrcode-universal'

export async function makeTicket(value: Input, options: EncodeOptions = {}): Promise<PNGBytes> {
  const qr: QRMatrix = encode(value, options)
  return toPNG(qr, { size: (qr.size + 8) * 6 })
}
```

浏览器应用需要 DOM 类型。专用 Worker 入口单独使用 `WebWorker` 类型编译。Node.js 的 `Buffer` 已是 `Uint8Array`，直接传入视图即可保留偏移量和长度。

---

[文档首页](../README.zh-CN.md) · [编码与矩阵 →](encoding.md)
