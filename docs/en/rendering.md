# Rendering and styling

[Documentation](../README.md) · [Live demo](https://idigimon.github.io/qrcode-universal/?lang=en)

**English** · [简体中文](../zh-CN/rendering.md) · [繁體中文](../zh-TW/rendering.md) · [日本語](../ja/rendering.md) · [Français](../fr/rendering.md) · [Español](../es/rendering.md)

**In this chapter**

- [Size, margins, and pixel alignment](#section-1)
- [Colors and gradients](#section-2)
- [SVG markup and reusable parts](#section-3)
- [PNG bytes and streaming](#section-4)
- [Canvas and device pixel ratio](#section-5)
- [Logo sources and loading](#section-6)
- [Logo placement and protected patterns](#section-7)
- [Troubleshooting](#section-8)

Encode once and reuse the same `QRMatrix` when changing colors, output dimensions, or format. Use SVG for scalable graphics, PNG for portable image bytes, and Canvas for a preview you redraw in place.

```js
import { encode, toSVG, toPNG } from 'qrcode-universal'

const qr = encode('https://example.org/', { version: 3, ecl: 'H' })
const style = { size: (qr.size + 8) * 8, margin: 4, dark: '#183c34' }
const svg = toSVG(qr, style)
const png = await toPNG(qr, style)
```

<a name="section-1"></a>

## Size, margins, and pixel alignment

A module is one square of the grid. `qr.size` counts modules along one side, excluding the quiet zone. `size` is the entire output side including that zone, an integer from 1 to 4096 with a default of 256. `margin` is an integer number of modules on **each** edge. Its default and minimum are both 4.

For SVG and PNG, `side` equals `size`. Canvas uses `Math.round(size * pixelRatio)`. The renderer takes the largest whole number of pixels per module that fits, then centers the symbol.

```text
scale = floor(side / (qr.size + 2 * margin))
origin = floor((side - qr.size * scale) / 2)
```

`side` must fit at least one pixel per module including both margins and cannot exceed 4096. In the example, version 3 has 29 modules. A 296 px side gives 8 px per module and an origin of 32 px. At 257 px, the scale is 6 and the origin is 41. Any odd pixel left over goes to the right and bottom.

<a name="section-2"></a>

## Colors and gradients

`dark` defaults to `#000000` and `light` to `#ffffff`. Use six hexadecimal digits after `#`. Only `light` also accepts `'transparent'`. Check contrast against the actual surface behind a transparent code.

A `gradient` replaces the solid foreground. Set both `startColor` and `endColor`. A `'linear'` gradient runs from top left to bottom right across the symbol. A `'radial'` gradient starts at the center and reaches its final color at half the symbol width. Both exclude the quiet zone. Neither endpoint nor a solid foreground may equal an opaque background. Passing that check does not guarantee contrast.

<a name="section-3"></a>

## SVG markup and reusable parts

`toSVG` returns a complete SVG string synchronously. Gradients and a logo with a positive `borderRadius` require a nonblank `idPrefix`. Use a different prefix for each inline SVG and keep it stable between server and client. The renderer derives IDs from the prefix’s UTF-8 bytes in hexadecimal, with `-fg` and `-clip` suffixes.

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

`getSVGParts` returns geometry and references for building your own SVG tree. Optional fields appear when the corresponding feature is active.

| Field | Meaning |
| --- | --- |
| `size`, `origin`, `scale` | Output side in pixels, top and left offset in pixels, and pixels per module. |
| `dark`, `light` | Normalized foreground and background colors. |
| `d` | Horizontal runs in module coordinates. Use `fill="none"`, a one-module stroke and butt caps. |
| `gradient?` | `type`, `startColor`, `endColor`, the generated `id` and the grid width `modules`. Use `url(#…)` as the stroke reference. |
| `logo?` | `href`, `x`, `y`, `width`, `height`, `borderRadius` and optional `clipId` and `crossOrigin`. Geometry uses modules. |
| `logo.plate?` | Background rectangle with `x`, `y`, `width`, `height` in modules and a `fill` color. |

Draw the background in output pixels. Apply `translate(origin origin) scale(scale)` to the path, logo plate and image, substituting the returned values. Reference the clip with `url(#…)` when `clipId` is present. The path still includes the modules beneath the logo, so draw the plate and image last.

<a name="section-4"></a>

## PNG bytes and streaming

`toPNG` returns `Promise<PNGBytes>`. Each result is a `Uint8Array` with its own `ArrayBuffer`, suitable for `new Blob([bytes], { type: 'image/png' })`. PNG generation works without a DOM or Canvas. Flat colors use 1-bit grayscale or indexed pixels. A logo or gradient selects RGB or RGBA.

```js
import { createWriteStream } from 'node:fs'
import { pipeline } from 'node:stream/promises'
import { encode } from 'qrcode-universal/core'
import { toPNG, toPNGStream } from 'qrcode-universal/png'

const qr = encode('https://example.org/')
const bytes = await toPNG(qr, { size: 512, compression: 'store' })
await pipeline(toPNGStream(qr, { size: 2048 }), createWriteStream('ticket.png'))
```

`compression: 'auto'` uses native deflate when both `CompressionStream` and `ReadableStream` are available. Otherwise it writes uncompressed blocks in JavaScript. `'store'` always selects those blocks. A failure during native compression rejects the operation.

`toPNGStream` returns an async generator. Validation runs on the first read. Consume all chunks in order to obtain one complete PNG. Breaking out of a `for await` loop cancels active compression. Discard partial output if iteration fails or stops early.

Logo pixel arrays from other frames are accepted. `toPNG` captures the pixels when called. `toPNGStream` captures them on the first `next()` call. You can reuse the source array after the corresponding call returns, even while compression continues.

<a name="section-5"></a>

## Canvas and device pixel ratio

`drawCanvas(canvas, qr, options)` replaces the backing buffer and returns `void`. Use a dedicated canvas and set its CSS dimensions separately. `pixelRatio` defaults to 1 and must be finite and positive. This browser example caps the requested device pixel ratio to keep the buffer within the size limit.

```js
import { encode, drawCanvas } from 'qrcode-universal'

const canvas = document.createElement('canvas')
document.body.append(canvas)
const size = 296
canvas.style.width = canvas.style.height = size + 'px'
const pixelRatio = Math.min(window.devicePixelRatio || 1, 4096 / size)
drawCanvas(canvas, encode('https://example.org/'), { size, pixelRatio })
```

### Path2D and server-side Canvas

`path2D: 'auto'` uses a compatible native path when available and falls back to `fillRect` for horizontal runs. Use `'off'` to force rectangle drawing or pass a factory that returns a fresh path with `rect()`. Each canvas caches one path. Reuse the context, matrix object, factory and geometry to reuse that path when only the color changes.

For Node.js, install a compatible backend separately, for example with `pnpm add @napi-rs/canvas`. Use its own path constructor. The 2D context must support `fillRect` and `fillStyle`. Gradients need the corresponding gradient method and `addColorStop`. Logos also need `getImageData` and `putImageData`.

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

## Logo sources and loading

SVG accepts a URL or decoded pixels in `logo.src`. A URL stays an external reference. Use a relative path or an HTTPS URL without embedded credentials. Protocol-relative URLs, HTTP, `data:` and `blob:` inputs are rejected. PNG and Canvas require decoded pixels. Supplying pixels to SVG embeds a PNG in the markup for offline use.

In a browser, serve `mark.svg` next to the page. `loadLogo` decodes it on a separate canvas. The default `crossOrigin` is `'anonymous'`. For authenticated requests, use `'use-credentials'` with a server that permits the request via CORS. Call `controller.abort()` to cancel a pending load. On an external SVG image, `logo.crossOrigin` sets the image attribute.

Import `checkLogoPlacement(qr, options?)` and the `LogoPlacementOptions` type from `qrcode-universal`. This synchronous check validates the box and plate without fetching or decoding an image. It returns `void` on success and throws `QRError` with `INVALID_INPUT` for an invalid matrix, `INVALID_OPTION` for invalid geometry or `LOGO_OVERLAP` for a collision or an out-of-bounds placement.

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

In Node.js, supply `LogoPixels` directly. Source `width` and `height` are integers from 1 to 4096 **in pixels**. `data` must be a `Uint8Array` or `Uint8ClampedArray` of exactly `4 * width * height` bytes in tightly packed RGBA8 rows with straight alpha. The example uses two colored pixels.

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

## Logo placement and protected patterns

The logo box uses **modules**. The source image is centered inside the box with its aspect ratio preserved.

| Option | Default and limits |
| --- | --- |
| `width`, `height` | Positive integers. One dimension alone sets both. Explicit sizes never shrink. If both are omitted, the side defaults to `2 * Math.ceil(qr.size / 20) - 1`. In version 1 it defaults to 1 when `x` and `y` are omitted, `excavate` is true and `padding` is positive. |
| `x`, `y` | Top-left corner relative to the symbol, excluding the margin. Centered by default. Fractional offsets are allowed. |
| `excavate` | `true` paints an opaque plate in `light`, or white on a transparent background. `false` overlays the image directly and ignores padding. |
| `padding` | Defaults to 1 on each edge. Nonnegative. The plate expands outward to whole module boundaries. |
| `borderRadius` | Defaults to 0. Cannot be negative or exceed half the shorter side of the box. |

The entire box and plate must stay within the symbol and avoid function modules, even light ones. In version 7 an alignment pattern blocks even a one-module centered logo. Move the logo or remove it. For branded codes, start with `ecl: 'H'` and scan the final image at the intended display or print size.

<a name="section-8"></a>

## Troubleshooting

Check `QRError.code`. SVG and Canvas throw synchronously. Await `loadLogo` and `toPNG` inside the error handler’s `try` block and include the entire loop when streaming.

| Code | What to check |
| --- | --- |
| `INVALID_INPUT` | Pass a matrix from `encode()`. |
| `INVALID_OPTION` | Check color syntax, contrast, margin, pixel ratio, compression and logo data. |
| `INVALID_SIZE` | Increase the output size or reduce the pixel ratio if the buffer exceeds 4096. |
| `SVG_ID_REQUIRED` | Provide a stable, unique `idPrefix`. |
| `LOGO_LOAD_FAILED` | Check browser APIs, URL availability, CORS and cancellation. |
| `LOGO_OVERLAP` | Move the logo away from reserved patterns or reduce its footprint. |
| `CANVAS_UNAVAILABLE` | Check the 2D context and the operations required by the style. |
| `PNG_ENCODE_FAILED` | Discard partial data and retry with `compression: 'store'` if appropriate. |

---

[← Encoding](encoding.md) · [Documentation](../README.md) · [Components and SSR →](components.md)
