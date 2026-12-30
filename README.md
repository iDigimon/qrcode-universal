# qrcode-universal

[![NPM version][npm-image]][npm-url]
[![Node.js CI][ci-image]][ci-url]
[![npm download][download-image]][download-url]

[npm-image]: https://img.shields.io/npm/v/qrcode-universal.svg?style=flat-square
[npm-url]: https://www.npmjs.com/package/qrcode-universal
[ci-image]: https://github.com/iDigimon/qrcode-universal/actions/workflows/ci.yml/badge.svg
[ci-url]: https://github.com/iDigimon/qrcode-universal/actions/workflows/ci.yml
[download-image]: https://img.shields.io/npm/dm/qrcode-universal.svg?style=flat-square
[download-url]: https://www.npmjs.com/package/qrcode-universal

[**Full documentation**](docs/README.md) · [Installation](#installation) · [Try the interactive demo](https://idigimon.github.io/qrcode-universal/?lang=en)

Generate QR codes in the browser and Node.js. Encode text or bytes once, then reuse the matrix for SVG, PNG, Canvas, Vue 2, Vue 3, or React. The plain JavaScript entry has no third-party runtime dependencies.

The encoder supports UTF-8, binary data, all 40 QR Code Model 2 versions, four error correction levels, and eight masks.

## Documentation

[English](docs/README.md) · [简体中文](docs/README.zh-CN.md) · [繁體中文](docs/README.zh-TW.md) · [日本語](docs/README.ja.md) · [Français](docs/README.fr.md) · [Español](docs/README.es.md)

- [Browser and Node.js examples](docs/en/recipes.md) — Generate your first QR code with JavaScript or TypeScript.
- [Encoding](docs/en/encoding.md) — Choose a mode, version and error correction level.
- [Rendering and styling](docs/en/rendering.md) — Style SVG and PNG exports with gradients and logos, or draw on Canvas with Path2D.
- [Components and SSR](docs/en/components.md) — Integrate Vue 2, Vue 3 or React and hydrate server-rendered previews.
- [Web Workers](docs/en/workers.md) — Generate batches, limit concurrency and cancel jobs.
- [Troubleshooting](docs/en/troubleshooting.md) — Look up error codes and diagnose scanning problems.

## Installation

```sh
pnpm add qrcode-universal
```

The package supports **Node.js 16.0.0 and later** with ESM and CommonJS. Node.js 16 writes uncompressed PNG blocks in JavaScript, so files may be larger than on runtimes with native compression.

## Run from source

Use Node.js 24 and pnpm 12 for development. The repository pins tool and dependency versions in `packageManager` and `pnpm-lock.yaml`.

```sh
pnpm install --frozen-lockfile
pnpm example:browser
```

Open the URL printed by Vite to try gradients, a logo, error correction, and three preview formats. The [demo](https://idigimon.github.io/qrcode-universal/) follows your browser’s preferred languages and falls back to English. Choose a language to remember it on this device, or select **Auto** to follow the browser again.

Enable the centered logo to enter a relative path or HTTPS URL. Set the width, height, corner radius, and padding in QR modules. Turning off the backing plate also disables padding. Cross-origin mode defaults to `anonymous`. For images from another origin, the server must allow the request via CORS.

Run `pnpm example:node` to write SVG, PNG, and streamed PNG files to `examples/output/`. To try a local build, run `pnpm pack` and install the resulting archive in another project with `pnpm add /path/to/qrcode-universal-0.2.0.tgz`.

## One matrix, three outputs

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

In Node.js, write the bytes directly to a file. You don’t need a DOM or a native graphics library.

```js
import { writeFile } from 'node:fs/promises'
import { encode } from 'qrcode-universal/core'
import { toPNG } from 'qrcode-universal/png'

const matrix = encode('Hello, world! 🚀')
await writeFile('hello.png', await toPNG(matrix))
```

For CommonJS, use `const { encode, toSVG } = require('qrcode-universal')`. To use a plain script tag, copy `dist/qrcode-universal.iife.js` beside your HTML file and load it with `<script src="./qrcode-universal.iife.js"></script>`. The library is available as `QRCodeUniversal`.

## Import paths

One npm package provides all entry points with ESM, CommonJS, and TypeScript support. The root entry loads no frameworks. Install Vue or React in your app only if you use its adapter.

| Import path | Exports |
| --- | --- |
| `qrcode-universal` | `encode`, `toSVG`, `toPNG`, `drawCanvas`, `checkLogoPlacement`, `LogoPlacementOptions`, `QRError`, and shared types |
| `qrcode-universal/core` | `encode`, `QRError`, and encoding types |
| `qrcode-universal/advanced` | `encodeOptimized` for mixed segments and `encodeKanji` for QR Kanji mode |
| `qrcode-universal/svg` | `toSVG`, `getSVGParts` |
| `qrcode-universal/png` | `toPNG`, `toPNGStream` |
| `qrcode-universal/canvas` | `drawCanvas` |
| `qrcode-universal/browser` | `loadLogo` |
| `qrcode-universal/worker` | `createQRWorker`, `installQRWorker` |
| `qrcode-universal/vue2` | `QRCodeSVG` and `QRCodeCanvas` for Vue 2.7.16 |
| `qrcode-universal/vue3`, `qrcode-universal/vue` | The same two components for Vue 3.2+. Both paths resolve to one module. |
| `qrcode-universal/react` | `QRCodeSVG` and `QRCodeCanvas` for React 18 and 19 |

### Components

```vue
<script setup>
import { QRCodeSVG } from 'qrcode-universal/vue3'
</script>

<template>
  <QRCodeSVG value="https://example.org/" ecl="H" :size="296" label="Event registration" />
</template>
```

```jsx
import { QRCodeCanvas } from 'qrcode-universal/react'

export function Ticket({ url }) {
  return <QRCodeCanvas value={url} size={296} ssr="svg" label="Event registration" />
}
```

For Vue 2, import the components from `qrcode-universal/vue2` and register them locally in `components`. All three adapters accept text, bytes, or a precomputed matrix. Omit encoding options when passing a matrix.

For server-side rendering, use SVG for a scannable first render. Canvas draws on the client by default. Set `ssr="svg"` to show an SVG until the canvas is ready.

`QRCodeSVG` keeps external logo URLs in server-rendered markup and checks them again on mount to catch failures before hydration. When styles change, Canvas reuses pending requests or loaded images and skips failed URLs. After a failure, retry by changing `src` or `crossOrigin`, removing and restoring the logo, or remounting the component. Handle errors with `onLogoError` in React or Vue 3 TSX and `logo-error` in Vue templates.

### Gradients and logos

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

For gradients or rounded clipping in SVG, use a stable `idPrefix` unique to each code on the page. SVG and framework components accept same-origin relative URLs and HTTPS image URLs. To embed an image for offline use, pass decoded RGBA8 pixels as `{ width, height, data }`. In Node.js, supply the pixels yourself. The library makes no implicit network requests.

`checkLogoPlacement` checks the logo and backing plate in QR modules before you load the image. The plate defaults to one module of padding per side. On version 1, a centered logo with a padded plate defaults to 1 × 1 module when you omit `x` and `y`. Explicit sizes never shrink. Overlap with a reserved pattern throws `LOGO_OVERLAP`. Version 7 reserves the center, so move or remove the logo. Use level H, keep both gradient endpoints distinct from the background, and test scans on real devices.

### Encoding and rendering options

- `encode` defaults to `ecl: 'M'`. It picks a single numeric, alphanumeric, or byte segment, finds the smallest version that fits, and compares all eight masks. You can specify `version` from 1 to 40 or `mask` from 0 to 7. Non-ASCII text uses UTF-8 with ECI 26. Raw bytes are preserved.
- `encodeOptimized` uses dynamic programming to choose segments. It uses UTF-8 for Shift_JIS extensions such as `①` and ambiguous symbols such as `～`. Set `kanji: false` to skip Kanji while retaining numeric and alphanumeric optimization. Without Shift_JIS support it skips Kanji automatically, and `encodeKanji` throws.
- `size` defaults to 256 pixels including the quiet zone. The maximum side length is 4096 pixels. Set `margin` to at least four modules. The default colors are black on white. Both `dark` and `light` accept six-digit hex colors, and `light` also accepts `'transparent'`.
- `toPNG` returns a Promise. It uses native compression when available and falls back to JavaScript. Set `compression: 'store'` to force uncompressed blocks. `toPNGStream` returns an async iterable that works with Node.js `pipeline`.
- `toPNG` captures the logo pixels when called. `toPNGStream` captures them on the first `next()`. You can reuse the pixel data after that call.
- `drawCanvas` defaults to `pixelRatio: 1`. Framework components read the device pixel ratio after mounting. `path2D` detects support automatically. Pass `'off'` to disable it or provide a factory for a compatible path. In Node.js, supply a compatible 2D canvas.
- Inspect `QRError.code` for failures such as `DATA_TOO_LONG`, `INVALID_SIZE`, and `SVG_ID_REQUIRED`. Asynchronous errors propagate through the Promise or iterator.

### Mixed segments and streamed PNG

For long runs of digits interspersed with other text, try the advanced encoder. At the default error correction level M, the example below needs version 2 as a single byte segment. Splitting it into numeric, byte, and numeric segments fits version 1.

```js
import { createWriteStream } from 'node:fs'
import { pipeline } from 'node:stream/promises'
import { encodeOptimized } from 'qrcode-universal/advanced'
import { toPNGStream } from 'qrcode-universal/png'

const qr = encodeOptimized('01234567890x01234567890')
await pipeline(toPNGStream(qr, { size: 580 }), createWriteStream('ticket.png'))
```

For batch generation in a browser, call `installQRWorker(self)` in a separate worker script. In the main thread, pass the Worker instance to `createQRWorker`. Await `client.generate({ value, format: 'png' }, signal)` for PNG bytes or use `'svg'` for a string. Call `client.close()` when you’re done.

`generate` copies only the visible bytes of each input and logo view, including views over `SharedArrayBuffer`. Pause concurrent writes during the call.

## Examples and verification

The `examples/` directory includes the interactive demo, a standalone `vanilla.html`, Node.js file exports, a Web Worker queue, React JSX, and Vue 2 and Vue 3 single-file components.

```sh
pnpm typecheck
pnpm test
pnpm test:coverage
pnpm exec playwright install chromium firefox webkit
pnpm test:browser
pnpm test:pack
pnpm bench
```

Browser tests cover the interactive demo, the standalone script, workers, SSR hydration, and decoding after updates in all three frameworks. `pnpm test:coverage` writes the Node.js coverage report to `coverage/lcov.info`.

Package tests install the same tarball in six temporary projects and require registry access. Run `pnpm test:pack --browser` to also check SSR, hydration and updates with React 18 and Vue 3.2 in Chromium. Use `pnpm test:pack --keep` to retain the verified package in `artifacts/`.

## License

MIT. The encoder is based on Project Nayuki’s [QR Code generator v1.8.0](https://github.com/nayuki/QR-Code-generator/tree/v1.8.0/typescript-javascript). The upstream license in `src/core/vendor/LICENSE` ships as `dist/LICENSE.nayuki`.
