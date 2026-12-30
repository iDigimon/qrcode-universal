# 渲染与样式

[文档首页](../README.zh-CN.md) · [在线示例](https://idigimon.github.io/qrcode-universal/?lang=zh-CN)

[English](../en/rendering.md) · **简体中文** · [繁體中文](../zh-TW/rendering.md) · [日本語](../ja/rendering.md) · [Français](../fr/rendering.md) · [Español](../es/rendering.md)

**本章目录**

- [尺寸、静区与像素对齐](#section-1)
- [颜色与渐变](#section-2)
- [SVG 字符串与可复用的绘图数据](#section-3)
- [PNG 字节与流式输出](#section-4)
- [Canvas 与设备像素比](#section-5)
- [Logo 来源与加载](#section-6)
- [Logo 布局与功能图案保护](#section-7)
- [常见错误](#section-8)

只需编码一次。调整颜色、尺寸或输出格式时，可复用同一个 `QRMatrix`。需要缩放时选 SVG，需要可直接保存的图片字节时选 PNG，需要在原处反复刷新预览时选 Canvas。

```js
import { encode, toSVG, toPNG } from 'qrcode-universal'

const qr = encode('https://example.org/', { version: 3, ecl: 'H' })
const style = { size: (qr.size + 8) * 8, margin: 4, dark: '#183c34' }
const svg = toSVG(qr, style)
const png = await toPNG(qr, style)
```

<a name="section-1"></a>

## 尺寸、静区与像素对齐

二维码网格中的每个小方格称为一个模块。`qr.size` 表示每边的模块数，不含静区。`size` 是含静区的输出边长，取 1 至 4096 的整数，默认为 256。`margin` 表示**每一侧**静区的模块数，必须为整数，默认值和最小值都是 4。

SVG 和 PNG 的 `side` 等于 `size`。Canvas 使用 `Math.round(size * pixelRatio)`。渲染器先计算每个模块能容纳的最大整数像素边长，再将二维码居中。

```text
scale = floor(side / (qr.size + 2 * margin))
origin = floor((side - qr.size * scale) / 2)
```

`side` 必须让包括两侧静区在内的每个模块至少占 1 像素，且不能超过 4096。上例中，版本 3 每边有 29 个模块。边长为 296 像素时，每个模块占 8 像素，起点偏移 32 像素。边长为 257 像素时，比例为 6，起点偏移 41 像素。无法均分的 1 像素留在右侧和底部。

<a name="section-2"></a>

## 颜色与渐变

`dark` 默认为 `#000000`，`light` 默认为 `#ffffff`。颜色格式为 `#` 加六位十六进制数字。只有 `light` 还可设为 `'transparent'`。使用透明背景时，请在最终展示的底色上检查对比度。

设置 `gradient` 后，渐变取代纯色前景。必须同时指定 `startColor` 和 `endColor`。`'linear'` 从二维码左上角渐变到右下角。`'radial'` 从中心向外渐变，半径达到二维码宽度的一半时使用终点色。两者都不包含静区。纯色前景或渐变的任一端点都不能与不透明背景同色。通过检查后仍需确认对比度是否足够。

<a name="section-3"></a>

## SVG 字符串与可复用的绘图数据

`toSVG` 同步返回完整的 SVG 字符串。使用渐变或 `borderRadius` 大于 0 的 Logo 时，必须提供非空白的 `idPrefix`。同一页面上的每个内联 SVG 应使用不同的前缀，服务端和客户端则要保持一致。渲染器将前缀的 UTF-8 字节转为十六进制，并通过 `-fg` 和 `-clip` 后缀生成引用 ID。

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

`getSVGParts` 返回构建自定义 SVG 节点树所需的几何数据和引用。可选字段随对应功能启用。

| 字段 | 含义 |
| --- | --- |
| `size`, `origin`, `scale` | 输出边长（像素）、距左边和上边的偏移量（像素）、每个模块的像素数。 |
| `dark`, `light` | 规范化后的前景色和背景色。 |
| `d` | 以模块为坐标单位的水平连续线段。使用 `fill="none"`，描边宽度为 1 个模块，线帽用 `butt`。 |
| `gradient?` | `type`、`startColor`、`endColor`、生成的 `id` 和网格宽度 `modules`。用 `url(#…)` 引用渐变作为描边。 |
| `logo?` | `href`、`x`、`y`、`width`、`height`、`borderRadius`，以及可选的 `clipId` 和 `crossOrigin`。位置与尺寸以模块为单位。 |
| `logo.plate?` | 底板矩形，含以模块为单位的 `x`、`y`、`width`、`height` 和填充色 `fill`。 |

先按输出像素绘制背景。将返回值代入 `translate(origin origin) scale(scale)`，应用于路径、Logo 底板和图像。有 `clipId` 时用 `url(#…)` 引用裁剪路径。二维码路径仍包含 Logo 下方的模块，因此最后再绘制底板和图像。

<a name="section-4"></a>

## PNG 字节与流式输出

`toPNG` 返回 `Promise<PNGBytes>`。每个结果都是带有独立 `ArrayBuffer` 的 `Uint8Array`，可直接用于 `new Blob([bytes], { type: 'image/png' })`。生成 PNG 无需 DOM 或 Canvas。纯色图使用 1 位灰度或索引色。添加 Logo 或渐变后使用 RGB 或 RGBA。

```js
import { createWriteStream } from 'node:fs'
import { pipeline } from 'node:stream/promises'
import { encode } from 'qrcode-universal/core'
import { toPNG, toPNGStream } from 'qrcode-universal/png'

const qr = encode('https://example.org/')
const bytes = await toPNG(qr, { size: 512, compression: 'store' })
await pipeline(toPNGStream(qr, { size: 2048 }), createWriteStream('ticket.png'))
```

`compression: 'auto'` 在 `CompressionStream` 和 `ReadableStream` 均可用时使用原生 deflate，否则通过 JavaScript 写入未压缩的数据块。`'store'` 始终写入未压缩块。若原生压缩在运行中失败，操作会报错。

`toPNGStream` 返回异步生成器，首次读取时校验参数。按顺序读取全部数据块才能得到一张完整的 PNG。提前退出 `for await` 循环会取消正在进行的压缩。迭代失败或提前结束时，应丢弃已输出的不完整数据。

可以传入其他 iframe 创建的 Logo 像素数组。`toPNG` 在调用时读取像素，`toPNGStream` 在首次调用 `next()` 时读取。相应的调用返回后即可复用原数组，无需等待压缩完成。

<a name="section-5"></a>

## Canvas 与设备像素比

`drawCanvas(canvas, qr, options)` 会重置画布缓冲区，返回 `void`。请使用专用画布，另行设置 CSS 显示尺寸。`pixelRatio` 默认为 1，必须为有限正数。下面的浏览器示例为设备像素比设置上限，避免缓冲区超出尺寸限制。

```js
import { encode, drawCanvas } from 'qrcode-universal'

const canvas = document.createElement('canvas')
document.body.append(canvas)
const size = 296
canvas.style.width = canvas.style.height = size + 'px'
const pixelRatio = Math.min(window.devicePixelRatio || 1, 4096 / size)
drawCanvas(canvas, encode('https://example.org/'), { size, pixelRatio })
```

### Path2D 与服务端 Canvas

`path2D: 'auto'` 优先使用兼容的原生路径，不可用时通过 `fillRect` 逐段绘制横向连续区域。设为 `'off'` 可强制绘制矩形，也可以传入每次返回带 `rect()` 方法的新路径的工厂函数。每块画布缓存一条路径。仅修改颜色时，保持上下文、矩阵对象、工厂函数和几何参数不变，即可复用路径。

在 Node.js 中另行安装兼容的画布实现，例如运行 `pnpm add @napi-rs/canvas`，并使用该实现提供的路径构造函数。2D 上下文须支持 `fillRect` 和 `fillStyle`。绘制渐变需要对应的渐变方法和 `addColorStop`。绘制 Logo 还需要 `getImageData` 和 `putImageData`。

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

## Logo 来源与加载

SVG 的 `logo.src` 接受 URL 或已解码的像素。URL 会保留为外部引用。请使用相对路径或不含账号密码的 HTTPS 地址。协议相对地址、HTTP、`data:` 和 `blob:` 均不接受。PNG 和 Canvas 需要已解码的像素。将像素传给 SVG 时，渲染器会把 PNG 嵌入 SVG，方便离线使用。

在浏览器中，将 `mark.svg` 部署到与页面相同的目录。`loadLogo` 在独立画布上解码图片。`crossOrigin` 默认为 `'anonymous'`。若请求需要携带凭据，请使用 `'use-credentials'`，并确保服务器通过 CORS 允许该请求。调用 `controller.abort()` 可取消正在进行的加载。SVG 引用外部图片时，`logo.crossOrigin` 设置图像元素的对应属性。

从 `qrcode-universal` 导入 `checkLogoPlacement(qr, options?)` 和类型 `LogoPlacementOptions`。该函数同步检查布局框和底板，无需下载或解码图片。检查通过时返回 `void`，失败时抛出 `QRError`。矩阵无效时错误码为 `INVALID_INPUT`，布局参数无效时为 `INVALID_OPTION`，与功能模块重叠或越界时为 `LOGO_OVERLAP`。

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

在 Node.js 中直接提供 `LogoPixels`。源图的 `width` 和 `height` 以**像素**为单位，取 1 至 4096 的整数。`data` 必须是 `Uint8Array` 或 `Uint8ClampedArray`，长度恰好为 `4 * width * height` 字节。像素按行紧密排列，使用非预乘 Alpha 的 RGBA8 格式。示例使用两个不同颜色的像素。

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

## Logo 布局与功能图案保护

Logo 布局框以**模块**为单位。源图在框内居中，保持原始宽高比。

| 选项 | 默认值与限制 |
| --- | --- |
| `width`, `height` | 必须为正整数。只指定一边时，另一边取相同值。显式指定的尺寸不会自动缩小。两者均省略时，默认边长为 `2 * Math.ceil(qr.size / 20) - 1`。版本 1 中，若省略 `x` 和 `y`、启用底板且 `padding` 大于 0，默认边长为 1。 |
| `x`, `y` | 相对于二维码左上角的位置，不计静区。默认居中，允许小数偏移。 |
| `excavate` | `true` 使用 `light` 绘制不透明底板，背景透明时底板为白色。`false` 直接叠加图像，忽略留白。 |
| `padding` | 每侧默认为 1，不能为负数。底板向外扩展到整数模块边界。 |
| `borderRadius` | 默认为 0，不能为负数或超过布局框短边的一半。 |

布局框及底板必须完全位于二维码内，并避开所有功能模块，包括浅色模块。版本 7 的中心是校正图案，即使 Logo 只有一个模块，居中放置也会重叠。请移动或移除 Logo。使用品牌标志时，建议先设置 `ecl: 'H'`，然后按照实际显示或打印尺寸扫码验证。

<a name="section-8"></a>

## 常见错误

检查 `QRError.code`。SVG 和 Canvas 同步抛出错误。在 `try` 块内用 `await` 等待 `loadLogo` 和 `toPNG`。流式输出时，应将整个迭代循环放进 `try` 块。

| 错误码 | 检查与处理 |
| --- | --- |
| `INVALID_INPUT` | 传入 `encode()` 返回的矩阵。 |
| `INVALID_OPTION` | 检查颜色格式、对比度、静区、像素比、压缩方式和 Logo 数据。 |
| `INVALID_SIZE` | 增大输出尺寸。若缓冲区边长超过 4096，则降低像素比。 |
| `SVG_ID_REQUIRED` | 提供稳定且唯一的 `idPrefix`。 |
| `LOGO_LOAD_FAILED` | 检查浏览器 API、图片地址、CORS 和请求是否已取消。 |
| `LOGO_OVERLAP` | 让 Logo 避开保留图案或减小其占用区域。 |
| `CANVAS_UNAVAILABLE` | 检查 2D 上下文是否支持当前样式所需的操作。 |
| `PNG_ENCODE_FAILED` | 丢弃不完整的数据，必要时改用 `compression: 'store'` 重试。 |

---

[← 编码与矩阵](encoding.md) · [文档首页](../README.zh-CN.md) · [组件与服务端渲染 →](components.md)
