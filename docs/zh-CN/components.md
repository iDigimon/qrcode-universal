# Vue 和 React 组件

[文档首页](../README.zh-CN.md) · [在线示例](https://idigimon.github.io/qrcode-universal/?lang=zh-CN)

[English](../en/components.md) · **简体中文** · [繁體中文](../zh-TW/components.md) · [日本語](../ja/components.md) · [Français](../fr/components.md) · [Español](../es/components.md)

**本章目录**

- [安装与入口选择](#section-1)
- [Vue 2 局部注册](#section-2)
- [Vue 3 的 SVG 预览](#section-3)
- [React 复用矩阵](#section-4)
- [通用属性与类型](#section-5)
- [Canvas 专属属性](#section-6)
- [共享矩阵与更新输入](#section-7)
- [Logo 加载与异步错误](#section-8)
- [服务端渲染与水合](#section-9)
- [无障碍与问题排查](#section-10)

希望页面在 JavaScript 加载前就能显示二维码时，可配合服务端渲染使用内联的 `QRCodeSVG`。如果需要浏览器在数据或样式变化时重绘位图，可选 `QRCodeCanvas`。两者接受相同的输入和样式选项。

<a name="section-1"></a>

## 安装与入口选择

在已经使用下列框架之一的应用中安装这个包。

```sh
pnpm add qrcode-universal
```

| 框架 | 对等依赖版本 | 导入路径 |
| --- | --- | --- |
| Vue 2 | `^2.7.16` | `qrcode-universal/vue2` |
| Vue 3 | `^3.2.0` | `qrcode-universal/vue3` / `qrcode-universal/vue` |
| React | `^18.0.0` / `^19.0.0` | `qrcode-universal/react` |

两个组件都采用具名导出。Vue 和 React 是可选的对等依赖，根入口不会加载它们。Vue 2 请使用 `/vue2`。Vue 3 的两个入口指向同一个模块。React 网页示例还需要版本匹配的 `react-dom`。

<a name="section-2"></a>

## Vue 2 局部注册

在 Vue 2.7.16 的单文件组件中，使用 `components` 注册导入的组件。传入数值时写 `:size`，直接写 `size="296"` 会传入字符串。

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

## Vue 3 的 SVG 预览

请将一张小图放在网站的 `/mark.svg` 路径下，供 Vue 3 和 React 示例使用。Vue 模板中的 `:id-prefix`、`:pixel-ratio` 和 `:path2-d` 对应同名的驼峰式 JavaScript 属性。同一页面上多次使用本示例时，每个实例都要传入不同的前缀。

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

## React 复用矩阵

将示例保存为支持 JSX 的项目中的 `Ticket.jsx`。`useId()` 提供 SVG 前缀。`useMemo` 让 Logo 发生变化时仍能沿用原矩阵。如果框架使用 React 服务端组件，请在客户端组件内部创建矩阵。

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

## 通用属性与类型

各框架入口均导出 `QRCodeSVGProps` 和 `QRCodeCanvasProps`。从导入组件的同一路径导入对应的属性类型，从包的根入口导入共用数据类型。

```ts
import type { QRCodeSVGProps, QRCodeCanvasProps } from 'qrcode-universal/react'
import type { QRMatrix, Gradient, LogoOptions, LogoPixels, QRError } from 'qrcode-universal'
```

| 属性 | 类型 | 用法 |
| --- | --- | --- |
| `value` | `string`, `Uint8Array`, `QRMatrix` | 必填。非空字符串、非空字节数组或已编码的矩阵。 |
| `ecl` | `Ecl` | `L`、`M`（默认）、`Q` 或 `H`。带 Logo 时建议先试 `H`。 |
| `version` | `number` | 1–40 的整数。省略时自动选择能容纳数据的最小版本。 |
| `mode` | `'auto'`, `Mode` | `auto`（默认）、`numeric`、`alphanumeric` 或 `byte`。字节数组仅支持 `auto` 或 `byte`。 |
| `mask` | `'auto'`, `Mask` | `auto`（默认）会比较全部掩码。指定 0–7 的整数可固定掩码。 |
| `size` | `number` | 含静区的边长，单位为 CSS 像素。取值为 1–4096 的整数，默认 256。 |
| `margin` | `number` | 每侧静区的模块数。使用整数，默认值和最小值均为 4。 |
| `dark`, `light` | `Color` | 六位十六进制 RGB 颜色，默认分别为 `#000000` 和 `#ffffff`。`light` 也接受 `transparent`。 |
| `gradient` | `Gradient` | 覆盖前景色。将 `type` 设置为 `linear` 或 `radial`，并提供 `startColor` 和 `endColor`。 |
| `logo` | `LogoOptions<LogoPixels \| string>` | 可选的图片和布局设置，详见下方 Logo 一节。 |
| `idPrefix` | `string` | SVG 引用的前缀，需保持稳定且在当前页面唯一。对 SVG 使用渐变或圆角裁剪时必填，包括 Canvas 的 SVG 预览。 |
| `label` | `string` | 无障碍名称。省略或传入空字符串时使用 `QR code`。 |

<a name="section-6"></a>

## Canvas 专属属性

| 属性 | 类型 | 用法 |
| --- | --- | --- |
| `ssr` | `'placeholder' \| 'svg'` | `placeholder`（默认）预留空间。`svg` 在首次绘制完成前显示可扫码的预览。 |
| `pixelRatio` | `number` | 正的有限数值。绘制时默认读取浏览器的设备像素比，无法获取时用 1。 |
| `path2D` | `'auto' \| 'off' \| (() => RectPath)` | `auto`（默认）自动检测 Path2D。`off` 按连续的模块段绘制矩形。传入工厂函数时，每次应返回新的兼容路径对象，实现 `rect(x, y, width, height)`。 |

Canvas 的实际像素宽度为 `Math.round(size * pixelRatio)`，至少要容纳 `qr.size + 2 * margin` 个模块，且不能超过 4096 像素。若组件宽度为 296 CSS 像素、像素比为 2，则位图宽度为 592 像素。保持自定义路径工厂的引用稳定，只改颜色时即可复用路径。

<a name="section-7"></a>

## 共享矩阵与更新输入

同一份 `QRMatrix` 可以交给多个组件和渲染器。传入矩阵时，请省略 `version`、`ecl`、`mode` 和 `mask`。即使指定的值与矩阵相同，也会触发 `INVALID_OPTION`。需要混合分段或 Kanji 模式时，请先通过 `/advanced` 编码。

```js
import { encodeOptimized } from 'qrcode-universal/advanced'
import { toPNG } from 'qrcode-universal/png'

const qr = encodeOptimized('01234567890x01234567890', { ecl: 'H' })
const png = await toPNG(qr, { size: 592 })
```

Vue 用 `:value="qr"` 绑定矩阵，JSX 用 `value={qr}`。数据或编码选项变化时重新计算矩阵。更新字节数组或嵌套的样式对象时，请替换整个对象。Vue 的计算属性或 React 的 `useMemo` 能避免只改颜色时重新编码。

<a name="section-8"></a>

## Logo 加载与异步错误

`logo.src` 接受相对路径、HTTPS 地址或已解码的 `LogoPixels`。像素数据的 `width` 和 `height` 均为 1–4096 像素，`data` 是按行紧密排列、未预乘 Alpha 的 RGBA8 数据，类型为 `Uint8Array` 或 `Uint8ClampedArray`。以下布局选项的单位为二维码模块。

- `width` 和 `height` 必须是正整数。只传一个尺寸时，另一个取相同的值。默认根据二维码大小选择正方形区域。`x` 和 `y` 表示左上角在矩阵中的坐标，默认居中。
- `excavate` 默认为 `true`，会添加底板，每边的 `padding` 默认为 1。`borderRadius` 默认为 0，最大为短边长度的一半。
- `crossOrigin` 接受 `anonymous` 或 `use-credentials`。Canvas 默认使用 `anonymous`。加载跨域图片时，图片服务器必须允许跨域读取像素。

`QRCodeSVG` 将像素数据内嵌为 PNG。若传入图片地址，服务端渲染时也会输出 `<image>`。组件挂载时会重新检查初始地址，以便处理水合前发生的加载错误。加载失败时会移除 Logo、底板和裁剪路径。更换 `src` 或 `crossOrigin` 可以重试。

Canvas 等待图片加载时会先绘制完整的二维码。`src` 和 `crossOrigin` 不变时，组件会复用进行中的请求或已解码的像素，并应用最新样式。加载失败时二维码仍然可见，修改样式不会触发重试。要重试，可以更换图片地址或跨域模式、移除后重新添加 Logo，或重新挂载组件。更换图片地址或卸载组件会取消进行中的请求。

Vue 模板使用 `@logo-error="handleError"`，React 和 Vue 3 TSX 使用 `onLogoError={handleError}`。处理函数会收到 `QRError`，错误码通常为 `LOGO_LOAD_FAILED`。同步校验错误由框架的常规错误机制处理。出现 `LOGO_OVERLAP` 时，移动、缩小或移除 Logo 和底板，避开保留区域。

<a name="section-9"></a>

## 服务端渲染与水合

`QRCodeSVG` 在服务端生成原生 SVG 节点。Canvas 默认只输出指定尺寸的空画布，挂载后才编码。若父组件已预先创建矩阵，仍需承担这部分编码开销。设置 `ssr="svg"` 后，容器里最初有一个可见的 SVG 和一个隐藏的 Canvas。客户端首次绘制完成就会替换预览，无需等待 Logo 加载完毕。

服务端和客户端首次渲染时，输入、尺寸、选项、组件顺序和 ID 必须一致。避免将时间戳或随机数用作前缀。跨端只传递可序列化的数据，在各端重新生成矩阵，因为 JSON 无法保留 `QRMatrix.get` 方法。以上面的 React 组件为例，在服务端入口执行以下渲染代码。

```jsx
import React from 'react'
import { renderToString } from 'react-dom/server'
import Ticket from './Ticket.jsx'

const html = renderToString(<Ticket />, { identifierPrefix: 'event-' })
// Insert html into <div id="ticket"></div> in the server response.
```

浏览器入口对同一个元素执行水合。页面中如果有多个 React 根节点，请分别指定不同的 `identifierPrefix`，并确保每个根节点的前缀在服务端和客户端保持一致。

```jsx
import React from 'react'
import { hydrateRoot } from 'react-dom/client'
import Ticket from './Ticket.jsx'

hydrateRoot(document.getElementById('ticket'), <Ticket />, {
  identifierPrefix: 'event-',
})
```

Vue 3 在两端都调用 `createSSRApp`，服务端使用 `renderToString`，客户端调用 `app.mount(host)`。Vue 2 需保证 `vue-server-renderer` 与 Vue 版本匹配，并挂载到服务端渲染的根元素上。由父组件提供稳定的 `idPrefix`，例如将条目 ID 和页面展示位置组合起来。

<a name="section-10"></a>

## 无障碍与问题排查

- 图片具有 `role="img"` 和 `aria-label`。用 `label` 描述用途，并提供文本链接或其他等效操作。不要将敏感内容写入标签。能扫描二维码的人都能读取其内容。
- `SVG_ID_REQUIRED` 表示渐变或裁剪缺少有效的前缀。不同图片若使用相同前缀，可能会错误地引用同一份 SVG 定义。
- 遇到 `INVALID_SIZE` 时检查静区、矩阵大小和设备像素比。遇到 `DATA_TOO_LONG` 时缩短输入或移除固定版本设置。请使用实际设备扫描带有最终配色和 Logo 的二维码。

---

[← 渲染与样式](rendering.md) · [文档首页](../README.zh-CN.md) · [Web Worker →](workers.md)
