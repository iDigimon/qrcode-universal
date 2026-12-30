# qrcode-universal · 使用指南

[English](README.md) · **简体中文** · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [Français](README.fr.md) · [Español](README.es.md)

浏览器和 Node.js 通用的二维码生成库。编码一次，可以输出 SVG、PNG、Canvas，或把矩阵直接交给 Vue 2、Vue 3 和 React 组件。支持 UTF-8、二进制、Model 2 全部 40 个版本、四档纠错和八种掩码。原生 JS 入口没有第三方运行时依赖。

[默认页面](https://idigimon.github.io/qrcode-universal/)会按浏览器的语言偏好选择界面语言，没有匹配项时使用英语。手动选择的语言会保存在本机，选择“自动”可恢复跟随浏览器。

[在线示例](https://idigimon.github.io/qrcode-universal/?lang=zh-CN)

| 目标 | 指南 |
| --- | --- |
| 运行首个示例、导出票券、使用普通脚本或 TypeScript | [浏览器与 Node.js](zh-CN/recipes.md) |
| 选择模式、判断容量、读取模块 | [编码与矩阵](zh-CN/encoding.md) |
| 控制尺寸、PNG 流、渐变、Logo 与 Path2D | [渲染与样式](zh-CN/rendering.md) |
| 接入 Vue 2、Vue 3、React，处理 SSR 预览与水合 | [组件与服务端渲染](zh-CN/components.md) |
| 批量生成、限制队列、取消任务 | [Web Worker](zh-CN/workers.md) |
| 定位错误、处理无法扫码的问题 | [错误与排查](zh-CN/troubleshooting.md) |

安装包支持 **Node.js 16.0.0 及以上版本**，可使用 ESM 或 CommonJS。Node.js 16 生成 PNG 时自动使用纯 JS 存储块，文件可能比启用原生压缩时更大。

## 安装

```sh
pnpm add qrcode-universal
```

## 从源码运行

开发环境建议使用 Node.js 24 和 pnpm 12。仓库中的 `packageManager` 和 `pnpm-lock.yaml` 固定了开发工具与依赖版本。

```sh
pnpm install --frozen-lockfile
pnpm example:browser
```

打开 Vite 输出的地址可切换渐变、Logo、纠错级别及三类预览并下载图片。

启用中心 Logo 后，可填写图片的相对路径或 HTTPS 网址，以二维码模块为单位设置宽度、高度、圆角半径和留白。关闭底板后，留白也会停用。跨域模式默认为 `anonymous`。加载跨域图片时，图片服务器需通过 CORS 允许该请求。

运行 `pnpm example:node` 在 `examples/output/` 生成 SVG、普通 PNG 和流式 PNG。运行 `pnpm pack` 构建并打包，在另一个项目用 `pnpm add /path/to/qrcode-universal-0.2.0.tgz` 安装本地文件，无需先发布到注册表。

## 一份矩阵，三种输出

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

在 Node.js 中直接写文件即可，不需要 DOM 或原生图形库。

```js
import { writeFile } from 'node:fs/promises'
import { encode } from 'qrcode-universal/core'
import { toPNG } from 'qrcode-universal/png'

const matrix = encode('你好，世界！🚀')
await writeFile('hello.png', await toPNG(matrix))
```

CommonJS 可用 `const { encode, toSVG } = require('qrcode-universal')`。无构建工具时将包内 `dist/qrcode-universal.iife.js` 复制到页面目录，通过 `<script src="./qrcode-universal.iife.js"></script>` 载入，使用全局变量 `QRCodeUniversal`。

## 导入路径

所有路径属于同一包，支持 ESM、CommonJS 和 TypeScript。主入口不会加载框架。应用只需要提供实际使用的 Vue 或 React。

| 路径 | 主要导出 |
| --- | --- |
| `qrcode-universal` | `encode`、`toSVG`、`toPNG`、`drawCanvas`、`checkLogoPlacement`、`LogoPlacementOptions`、`QRError`、公共类型 |
| `qrcode-universal/core` | `encode`、`QRError` 和编码类型 |
| `qrcode-universal/advanced` | `encodeOptimized` 自动混合分段、`encodeKanji` 强制 QR Kanji |
| `qrcode-universal/svg` | `toSVG`、`getSVGParts` |
| `qrcode-universal/png` | `toPNG`、`toPNGStream` |
| `qrcode-universal/canvas` | `drawCanvas` |
| `qrcode-universal/browser` | `loadLogo` |
| `qrcode-universal/worker` | `createQRWorker`、`installQRWorker` |
| `qrcode-universal/vue2` | Vue 2.7.16 的 `QRCodeSVG`、`QRCodeCanvas` |
| `qrcode-universal/vue3`、`qrcode-universal/vue` | Vue 3.2+ 的同名组件，两个路径指向相同模块 |
| `qrcode-universal/react` | React 18、19 的同名组件 |

### 组件

```vue
<script setup>
import { QRCodeSVG } from 'qrcode-universal/vue3'
</script>

<template>
  <QRCodeSVG value="https://example.org/" ecl="H" :size="296" label="活动报名" />
</template>
```

```jsx
import { QRCodeCanvas } from 'qrcode-universal/react'

export function Ticket({ url }) {
  return <QRCodeCanvas value={url} size={296} ssr="svg" label="活动报名" />
}
```

Vue 2 在组件的 `components` 中局部注册从 `qrcode-universal/vue2` 导入的组件。三个框架都接受文本、字节或预编码矩阵。传入矩阵时省略编码选项。SSR 优先用 SVG，Canvas 默认只在客户端绘制，`ssr="svg"` 可在绘制前保留可扫码的首屏图。

`QRCodeSVG` 在服务端输出中保留外部 Logo 地址，挂载时再次检查，以发现水合前的加载失败。Canvas 修改样式时会复用进行中的请求或已加载的图片，不会重试失败的请求。要重试请更改 `src` 或 `crossOrigin`，移除后重新添加 Logo，或重新挂载组件。在 React 和 Vue 3 TSX 中用 `onLogoError` 处理错误，在 Vue 模板中监听 `logo-error`。

### 样式与 Logo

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

SVG 使用渐变或圆角裁剪时传入稳定、页面内唯一的 `idPrefix`。SVG 和组件允许同站相对路径或 HTTPS 图片地址。独立离线导出用已解码的 `{ width, height, data }` RGBA8 像素。Node.js 由应用提供像素，不会隐式联网。

加载图片前，可用 `checkLogoPlacement` 按模块检查 Logo 和底板的位置。底板默认四周各留 1 个模块。版本 1 省略 `x` 和 `y` 时，带留白底板的居中 Logo 默认大小为 1 × 1 模块。显式指定的尺寸不会自动缩小。覆盖保留区域会抛出 `LOGO_OVERLAP`。版本 7 的中心有校正图案，请移动或移除 Logo。建议使用 H 级纠错，确保渐变两端的颜色都与背景有足够对比度，并用实际设备扫码验证。

### 编码和渲染选项

- `encode` 默认 `ecl: 'M'`，按内容选择单段 Numeric、Alphanumeric 或 Byte，自动选择最小可用版本并比较全部掩码。可指定 `version: 1..40`、`mask: 0..7`。非 ASCII 文本使用 UTF-8 与 ECI 26，原始字节按原样编码。
- `encodeOptimized` 使用动态规划选择分段。对 `①` 等 Shift_JIS 扩展字符和 `～` 等映射有歧义的符号，改用 UTF-8。设置 `kanji: false` 可禁用汉字模式，保留数字和字母数字分段优化。平台不支持 Shift_JIS 时会自动跳过汉字模式，此时调用 `encodeKanji` 会报错。
- `size` 默认 256，含静区。`margin` 至少 4 模块。像素边长上限 4096。默认黑色前景和白色背景，`dark`、`light` 使用六位 RGB，`light` 另支持 `transparent`。
- `toPNG` 始终返回 Promise。压缩默认使用系统能力，缺失时回退到纯 JS。`compression: 'store'` 强制使用无压缩块。`toPNGStream` 返回可以直接交给 Node.js `pipeline` 的异步迭代器。
- `toPNG` 在调用时读取 Logo 像素，`toPNGStream` 在首次调用 `next()` 时读取。之后即可复用原始像素数据。
- `drawCanvas` 的 `pixelRatio` 默认为 1，框架组件挂载后默认读取设备比例。`path2D` 默认自动探测，支持 `'off'` 或返回兼容路径的工厂。Node.js 应提供兼容 2D 画布。
- 编码和渲染错误通过 `QRError.code` 区分。例如超容量是 `DATA_TOO_LONG`，空间不足是 `INVALID_SIZE`，缺少 SVG 引用前缀是 `SVG_ID_REQUIRED`。异步错误通过 Promise 或迭代器返回。

### 混合分段和流式 PNG

需要压缩长数字与其他文字混排的内容时，可使用独立的高级编码入口。下面的内容按单个 Byte 段编码需 V2，自动分成数字、Byte、数字三段后可用 V1。两个例子都使用默认 M 级纠错。

```js
import { createWriteStream } from 'node:fs'
import { pipeline } from 'node:stream/promises'
import { encodeOptimized } from 'qrcode-universal/advanced'
import { toPNGStream } from 'qrcode-universal/png'

const qr = encodeOptimized('01234567890x01234567890')
await pipeline(toPNGStream(qr, { size: 580 }), createWriteStream('ticket.png'))
```

浏览器中批量生成可使用 `qrcode-universal/worker`。在独立 Worker 文件中执行 `installQRWorker(self)`，主线程把 Worker 实例传给 `createQRWorker`。调用 `client.generate({ value, format: 'png' }, signal)` 返回 PNG 字节，选择 `'svg'` 则返回字符串。处理完毕调用 `client.close()` 终止线程。

`generate` 仅复制输入和 Logo 像素视图内的字节，也支持基于 `SharedArrayBuffer` 的视图。调用期间请暂停并发写入。

## 源码示例与验证

仓库的 `examples/` 包含直接打开的 `vanilla.html`、交互页面、Node 文件导出、Web Worker 队列、React JSX 和两个版本的 Vue 单文件组件。

```sh
pnpm typecheck
pnpm test
pnpm test:coverage
pnpm exec playwright install chromium firefox webkit
pnpm test:browser
pnpm test:pack
pnpm bench
```

`pnpm test:coverage` 生成 Node.js 测试覆盖率报告 `coverage/lcov.info`。

浏览器验证覆盖交互页面、IIFE、Worker、三种框架的 SSR 水合及更新后回读。

安装验证会在 6 个临时项目中安装同一个压缩包，需要能访问依赖注册表。运行 `pnpm test:pack --browser` 还会在 Chromium 中验证 React 18 和 Vue 3.2 的 SSR、水合和更新。使用 `pnpm test:pack --keep` 可把验证通过的压缩包保留在 `artifacts/`。

## 许可

MIT。编码器基于 Project Nayuki 的 [QR Code generator v1.8.0](https://github.com/nayuki/QR-Code-generator/tree/v1.8.0/typescript-javascript)。原始许可位于 `src/core/vendor/LICENSE`，构建后随包提供 `dist/LICENSE.nayuki`。
