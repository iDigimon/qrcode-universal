# Errors and troubleshooting

[Documentation](../README.md) · [Live demo](https://idigimon.github.io/qrcode-universal/?lang=en)

**English** · [简体中文](../zh-CN/troubleshooting.md) · [繁體中文](../zh-TW/troubleshooting.md) · [日本語](../ja/troubleshooting.md) · [Français](../fr/troubleshooting.md) · [Español](../es/troubleshooting.md)

**In this chapter**

- [Catch failures at the right point](#section-1)
- [Error reference](#section-2)
- [Recover from a logo collision](#section-3)
- [The image renders but will not scan](#section-4)
- [Integration problems](#section-5)

<a name="section-1"></a>

## Catch failures at the right point

- `encode`, `encodeOptimized`, `encodeKanji`, `toSVG`, `getSVGParts`, `drawCanvas` and `createQRWorker` can throw synchronously.
- Use `await` inside `try` for `toPNG`, `loadLogo` and `client.generate`. Wrap the entire `for await` loop or `await pipeline(...)` for `toPNGStream`. Validation starts on the first read.
- Match `QRError.code` rather than message text. `QRErrorCode` is the TypeScript union of the nine codes below. Let unexpected errors propagate.

<a name="section-2"></a>

## Error reference

| `code` | What to check and how to recover |
| --- | --- |
| `INVALID_INPUT` | Check for empty data, an unpaired surrogate, an unsupported byte view or an invalid matrix. Pass a nonempty string, `Uint8Array` or the original matrix to the appropriate function. |
| `INVALID_OPTION` | Check option types, forced modes, colors, logo URLs and pixel length. Start with defaults and add one option at a time. |
| `DATA_TOO_LONG` | Remove a fixed `version`. For text, try `encodeOptimized`. Otherwise shorten the payload or explicitly choose a different correction level. Increasing image size cannot increase capacity. |
| `INVALID_SIZE` | With default margins, fit at least `qr.size + 8` pixels. Keep both requested size and rounded Canvas backing size at or below 4096. |
| `CANVAS_UNAVAILABLE` | Check `getContext('2d')` and backend methods. A transferred canvas may no longer be drawable. Try a fresh surface, SVG or PNG. |
| `PNG_ENCODE_FAILED` | Discard incomplete bytes. Retry once with `compression: 'store'` to bypass native compression. Check memory use for large images. |
| `LOGO_LOAD_FAILED` | Check the URL, CORS, cancellation and browser context. Use decoded pixels on the server. For a component, listen for `logo-error` or `onLogoError`. |
| `LOGO_OVERLAP` | The logo or its plate crosses the symbol boundary or a reserved module. Move, shrink or remove it. Higher correction does not disable this check. |
| `SVG_ID_REQUIRED` | Provide a nonblank, stable `idPrefix` for a gradient or rounded logo clip. Assign a unique prefix to each SVG in the same document. |

<a name="section-3"></a>

## Recover from a logo collision

Version 7 has an alignment pattern at the center. This example deliberately triggers the overlap check and retries without the logo. It preserves the data, version and correction level.

```js
import { encode, QRError, toPNG } from 'qrcode-universal'

const qr = encode('TICKET-42', { version: 7, ecl: 'H' })
const src = { width: 1, height: 1, data: Uint8Array.of(24, 60, 52, 255) }
const size = (qr.size + 8) * 8
let png
try {
  png = await toPNG(qr, { size, logo: { src, width: 3 } })
} catch (error) {
  if (!(error instanceof QRError) || error.code !== 'LOGO_OVERLAP') throw error
  png = await toPNG(qr, { size })
}
console.log(png.byteLength)
```

<a name="section-4"></a>

## The image renders but will not scan

1. Generate a black-on-white PNG with no logo. Use `size: (qr.size + 8) * 8` and the default margin. Scan the original file before resizing it.
2. Compare the decoded value with the exact input. Check leading zeros, whitespace, Unicode and line breaks. Compare binary payloads byte by byte with a decoder that exposes raw bytes.
3. Restore one style at a time. Check the lightest gradient color against the background, including the surface beneath transparent pixels. Leave all four margins intact when cropping or printing.
4. Test the final export at its real display or print size, with the intended devices and lighting. A successful digital round trip does not guarantee a camera can read the printed label.

<a name="section-5"></a>

## Integration problems

**`ERR_PACKAGE_PATH_NOT_EXPORTED`** · Use public subpaths such as `qrcode-universal/png`. Copy the IIFE as a static file for a classic script. Importing `qrcode-universal/dist/...` bypasses the package’s supported entry points.

**`RangeError`** · Check the call site. `qr.get(x, y)` requires integers from 0 to `qr.size - 1`. For a worker client, throttle submissions until a slot is free. Worker shutdown and file system errors also have their own error types.

**SSR** · An empty Canvas placeholder is expected before mounting. For a visible first render use `ssr="svg"`. Pass serializable input across the server boundary. JSON drops the matrix’s `get` method. Keep IDs stable and avoid rebuilding the matrix for color-only changes.

---

[← Web Workers](workers.md) · [Documentation](../README.md)
