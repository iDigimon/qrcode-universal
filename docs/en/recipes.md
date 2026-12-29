# Browser and Node.js recipes

[Documentation](../README.md) · [Live demo](https://idigimon.github.io/qrcode-universal/?lang=en)

**English** · [简体中文](../zh-CN/recipes.md) · [繁體中文](../zh-TW/recipes.md) · [日本語](../ja/recipes.md) · [Français](../fr/recipes.md) · [Español](../es/recipes.md)

**In this chapter**

- [1. Install the package](#section-1)
- [2. Write a ticket as SVG and PNG](#section-2)
- [3. Use a plain HTML file](#section-3)
- [4. Preview and download in a browser app](#section-4)
- [5. TypeScript](#section-5)

Start with a ticket URL. The first example writes two files from one matrix. The other examples are independent, so you can jump straight to the environment you use.

<a name="section-1"></a>

## 1. Install the package

```sh
pnpm add qrcode-universal
```

Use `npm install qrcode-universal` in an npm project. All subpaths come with this one package. For plain JavaScript you can omit React, Vue and native graphics dependencies. Consumers need Node.js 16.0.0 or newer. Building this repository uses a newer toolchain.

**Testing a local checkout?** In the repository, use Node.js 24 and run `pnpm install --frozen-lockfile` followed by `pnpm pack`. In a separate application, run `pnpm add /absolute/path/to/qrcode-universal-0.1.0.tgz`, substituting the archive path printed by the pack command.

<a name="section-2"></a>

## 2. Write a ticket as SVG and PNG

Save this as `ticket.mjs` and run `node ticket.mjs` in a writable directory. The extension enables ESM even when the surrounding package uses CommonJS.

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

**Expected output** · `3 29 byte 296`. The 29 modules plus a four-module border on each side make 37 cells. Eight pixels per cell give a 296 × 296 image. Both images should scan as `https://example.org/t/42`. Encoding a URL does not open it.

![ticket.png](../assets/ticket.png)

### CommonJS

Save as `ticket.cjs` and run `node ticket.cjs`. Use `require` with the same public paths. PNG generation is asynchronous in both module formats.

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

## 3. Use a plain HTML file

Copy `node_modules/qrcode-universal/dist/qrcode-universal.iife.js` beside `index.html`. Open the following file directly. The classic script defines `QRCodeUniversal` with the root functions and `loadLogo`. Use module imports for the advanced encoder, streams, workers and components.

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

## 4. Preview and download in a browser app

Use a bundler such as Vite to resolve the package import. This example shares a matrix between a 296 px preview and a 592 px download. The file comes from `toPNG`, so CSS and the display’s pixel ratio do not change its dimensions.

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

Types ship with the package. Use `module` and `moduleResolution` set to `NodeNext` for a Node.js project, or `module: "ESNext"` and `moduleResolution: "Bundler"` for a bundled app. Import types with `import type`. The root entry and the example below work without `lib.dom`.

```ts
import { encode, toPNG } from 'qrcode-universal'
import type { EncodeOptions, Input, PNGBytes, QRMatrix } from 'qrcode-universal'

export async function makeTicket(value: Input, options: EncodeOptions = {}): Promise<PNGBytes> {
  const qr: QRMatrix = encode(value, options)
  return toPNG(qr, { size: (qr.size + 8) * 6 })
}
```

For a browser app, include the DOM types. Compile a dedicated worker entry with `WebWorker` types separately. A local `Buffer` is already a `Uint8Array`. Preserve its offset and length by passing the view directly.

---

[Documentation](../README.md) · [Encoding →](encoding.md)
