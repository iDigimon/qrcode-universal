# Vue and React components

[Documentation](../README.md) · [Live demo](https://idigimon.github.io/qrcode-universal/?lang=en)

**English** · [简体中文](../zh-CN/components.md) · [繁體中文](../zh-TW/components.md) · [日本語](../ja/components.md) · [Français](../fr/components.md) · [Español](../es/components.md)

**In this chapter**

- [Install and choose an entry point](#section-1)
- [Vue 2 with local registration](#section-2)
- [Vue 3 with an SVG preview](#section-3)
- [React with a reusable matrix](#section-4)
- [Shared props and types](#section-5)
- [Canvas-only props](#section-6)
- [Share a matrix and update the input](#section-7)
- [Logos and asynchronous failures](#section-8)
- [Server rendering and hydration](#section-9)
- [Accessibility and troubleshooting](#section-10)

Render `QRCodeSVG` on the server to show an inline image before JavaScript loads. Choose `QRCodeCanvas` for a bitmap that the browser redraws as the data or style changes. Both accept the same input and styling options.

<a name="section-1"></a>

## Install and choose an entry point

Install the package in an application that already has one of the following frameworks.

```sh
pnpm add qrcode-universal
```

| Framework | Peer version | Import path |
| --- | --- | --- |
| Vue 2 | `^2.7.16` | `qrcode-universal/vue2` |
| Vue 3 | `^3.2.0` | `qrcode-universal/vue3` / `qrcode-universal/vue` |
| React | `^18.0.0` / `^19.0.0` | `qrcode-universal/react` |

Both components are named exports. Vue and React are optional peer dependencies. The root entry loads neither framework. Use `/vue2` for Vue 2. Both Vue 3 paths resolve to one module. The web examples for React use a matching version of `react-dom`.

<a name="section-2"></a>

## Vue 2 with local registration

In a Vue 2.7.16 single-file component, register the imported component in `components`. Bind numbers with `:size`. A quoted attribute such as `size="296"` passes a string.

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

## Vue 3 with an SVG preview

Serve a small image at `/mark.svg` for the Vue 3 and React examples. In Vue templates, use `:id-prefix`, `:pixel-ratio` and `:path2-d` for the corresponding JavaScript props. Supply a different prefix for every instance of this example.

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

## React with a reusable matrix

Save this as `Ticket.jsx` in a project with JSX support. `useId()` supplies the SVG prefix. `useMemo` keeps the same matrix when the logo changes. Create the matrix inside the client component if the framework uses React Server Components.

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

## Shared props and types

Each framework entry exports `QRCodeSVGProps` and `QRCodeCanvasProps`. Import the types from the same path as the components. Shared data types come from the package root.

```ts
import type { QRCodeSVGProps, QRCodeCanvasProps } from 'qrcode-universal/react'
import type { QRMatrix, Gradient, LogoOptions, LogoPixels, QRError } from 'qrcode-universal'
```

| Prop | Type | Behavior |
| --- | --- | --- |
| `value` | `string`, `Uint8Array`, `QRMatrix` | Required. A nonempty string, nonempty byte array or precomputed matrix. |
| `ecl` | `Ecl` | `L`, `M` (default), `Q` or `H`. Start with `H` for logos. |
| `version` | `number` | Integer 1–40. Omit to choose the smallest version that fits. |
| `mode` | `'auto'`, `Mode` | `auto` (default), `numeric`, `alphanumeric` or `byte`. Byte arrays require `auto` or `byte`. |
| `mask` | `'auto'`, `Mask` | `auto` (default) compares all masks. An integer 0–7 fixes one mask. |
| `size` | `number` | Side length in CSS pixels including the quiet zone. Integer 1–4096, default 256. |
| `margin` | `number` | Quiet zone on each side in whole modules. Default and minimum 4. |
| `dark`, `light` | `Color` | Six-digit RGB colors, default `#000000` and `#ffffff`. `light` also accepts `transparent`. |
| `gradient` | `Gradient` | Overrides the foreground. Set `type` to `linear` or `radial` and provide `startColor` and `endColor`. |
| `logo` | `LogoOptions<LogoPixels \| string>` | Optional image and placement. See the logo section below. |
| `idPrefix` | `string` | Stable, page-unique prefix for SVG references. Required for gradients or rounded logo clips in SVG, including a Canvas preview. |
| `label` | `string` | Accessible name. An omitted or empty label falls back to `QR code`. |

<a name="section-6"></a>

## Canvas-only props

| Prop | Type | Behavior |
| --- | --- | --- |
| `ssr` | `'placeholder' \| 'svg'` | `placeholder` (default) reserves space. `svg` shows a scannable preview until the first paint. |
| `pixelRatio` | `number` | Positive, finite number. Defaults to the browser’s device pixel ratio at paint time, or 1 if unavailable. |
| `path2D` | `'auto' \| 'off' \| (() => RectPath)` | `auto` (default) detects Path2D. `off` draws runs of modules with rectangles. A factory must return a fresh compatible path with `rect(x, y, width, height)`. |

The canvas backing width is `Math.round(size * pixelRatio)`. It must fit `qr.size + 2 * margin` modules and stay within 4096 pixels. A 296 px component at ratio 2 draws a 592 px bitmap. Keep a custom path factory stable so color-only updates can reuse the geometry.

<a name="section-7"></a>

## Share a matrix and update the input

Pass the same `QRMatrix` to multiple components and renderers. Omit `version`, `ecl`, `mode` and `mask` when passing a matrix, even if they match it. Combining them throws `INVALID_OPTION`. For mixed segments or Kanji mode, encode with `/advanced` first.

```js
import { encodeOptimized } from 'qrcode-universal/advanced'
import { toPNG } from 'qrcode-universal/png'

const qr = encodeOptimized('01234567890x01234567890', { ecl: 'H' })
const png = await toPNG(qr, { size: 592 })
```

Bind `qr` via `:value="qr"` in Vue or `value={qr}` in JSX. Recompute it when the data or encoding options change. Replace byte arrays and nested style objects on updates. Use a Vue computed property or React `useMemo` to avoid encoding again on a color change.

<a name="section-8"></a>

## Logos and asynchronous failures

Use a relative path, an HTTPS URL or decoded `LogoPixels` for `logo.src`. Pixel data has `width` and `height` of 1–4096 pixels and tightly packed, non-premultiplied RGBA8 `data` in a `Uint8Array` or `Uint8ClampedArray`. The placement options below use QR modules.

- `width` and `height` are positive integers. One dimension alone sets both. By default the component chooses a square based on the symbol size. `x` and `y` locate the top left within the matrix, centered by default.
- `excavate` defaults to `true`. It adds a background plate with `padding` of 1 on each side. `borderRadius` defaults to 0 and cannot exceed half the shorter side.
- `crossOrigin` accepts `anonymous` or `use-credentials`. Canvas defaults to `anonymous`. The image host must allow cross-origin pixel access for remote images.

`QRCodeSVG` embeds a PNG for pixels. For a URL, it emits an `<image>` even during SSR and rechecks the initial URL on mount to catch failures before hydration. On failure it removes the logo, plate and clip. Change `src` or `crossOrigin` to retry.

Canvas draws the complete code while the image loads. For the same `src` and `crossOrigin`, it reuses the pending request or decoded pixels and applies the latest style. After a failure the code stays visible and style changes do not retry the load. To retry, change the source or CORS mode, remove and restore the logo, or remount the component. Replacing the source or unmounting cancels a pending request.

Use `@logo-error="handleError"` in Vue templates or `onLogoError={handleError}` in React and Vue 3 TSX. The handler receives a `QRError`, typically `LOGO_LOAD_FAILED`. Synchronous validation errors go through normal framework error handling. For `LOGO_OVERLAP`, move, shrink or remove the logo and its plate to avoid reserved patterns.

<a name="section-9"></a>

## Server rendering and hydration

`QRCodeSVG` renders native SVG nodes on the server. Default Canvas renders an empty sized canvas and skips encoding until mount. Precomputing a matrix in the parent still pays that encoding cost. With `ssr="svg"`, a wrapper initially contains a visible SVG and a hidden canvas. The first client draw replaces the preview, even if a logo is still loading.

Use the same input, dimensions, options, component order and IDs for the server and first client render. Avoid timestamps and random prefixes. Pass serializable data across the boundary and rebuild matrices locally because `QRMatrix.get` cannot survive JSON. For the React example, render the following in the server entry.

```jsx
import React from 'react'
import { renderToString } from 'react-dom/server'
import Ticket from './Ticket.jsx'

const html = renderToString(<Ticket />, { identifierPrefix: 'event-' })
// Insert html into <div id="ticket"></div> in the server response.
```

Hydrate that same element in the browser entry. If a page has multiple React roots, give each a distinct `identifierPrefix` and match it across server and client.

```jsx
import React from 'react'
import { hydrateRoot } from 'react-dom/client'
import Ticket from './Ticket.jsx'

hydrateRoot(document.getElementById('ticket'), <Ticket />, {
  identifierPrefix: 'event-',
})
```

In Vue 3, use `createSSRApp` on both sides, `renderToString` on the server and `app.mount(host)` on the client. In Vue 2, match `vue-server-renderer` to the Vue version and mount on the server-rendered root. Supply stable `idPrefix` values from the parent, for example an item ID plus its location on the page.

<a name="section-10"></a>

## Accessibility and troubleshooting

- The image exposes `role="img"` and an `aria-label`. Describe the action in `label` and provide a text link or equivalent action. Keep private payloads out of the label. Anyone who can scan the image can read its content.
- `SVG_ID_REQUIRED` means a gradient or clip lacks a usable prefix. Duplicate prefixes can point different images to the same SVG definition.
- For `INVALID_SIZE`, check the margin, matrix size and device ratio. For `DATA_TOO_LONG`, shorten the input or remove a fixed version. Test the final colors and logo with a real scanner.

---

[← Rendering and styling](rendering.md) · [Documentation](../README.md) · [Web Workers →](workers.md)
