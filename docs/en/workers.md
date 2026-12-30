# Batch generation with Web Workers

[Documentation](../README.md) · [Live demo](https://idigimon.github.io/qrcode-universal/?lang=en)

**English** · [简体中文](../zh-CN/workers.md) · [繁體中文](../zh-TW/workers.md) · [日本語](../ja/workers.md) · [Français](../fr/workers.md) · [Español](../es/workers.md)

**In this chapter**

- [Connect two modules](#section-1)
- [Request and result](#section-2)
- [Bound the queue](#section-3)
- [Cancellation and shutdown](#section-4)

Use `qrcode-universal/worker` when a batch of images makes the page unresponsive. Each dedicated browser worker runs the regular `encode` function and renders SVG or PNG. A single preview can use the main thread and avoid the cost of starting a worker.

<a name="section-1"></a>

## Connect two modules

Place these files side by side in a browser project that bundles module workers, such as a Vite app. Serve the app over HTTP. The worker module installs its listener once. `installQRWorker(self)` returns a function that removes the listener.

`qr.worker.js`

```js
import { installQRWorker } from 'qrcode-universal/worker'

installQRWorker(self)
```

`main.js`

```js
import { createQRWorker } from 'qrcode-universal/worker'

const worker = new Worker(new URL('./qr.worker.js', import.meta.url), {
  type: 'module',
})
const client = createQRWorker(worker)
try {
  const bytes = await client.generate({
    value: 'TICKET-42',
    format: 'png',
    encode: { ecl: 'Q' },
    render: { size: 348 },
  })
  const svg = await client.generate({ value: 'TICKET-42', format: 'svg' })
  console.log(bytes[0], svg.startsWith('<svg')) // 137 true
} finally {
  client.close()
}
```

<a name="section-2"></a>

## Request and result

`client.generate(request, signal?)` → `Promise<PNGBytes>` / `Promise<string>`

| `QRRequest` | Type | Notes |
| --- | --- | --- |
| `value` | `string` / `Uint8Array` | Required. Pass raw input. A matrix contains a function and cannot be cloned. |
| `format` | `'png'` / `'svg'` | Required. Returns PNG bytes or an SVG string, respectively. |
| `encode?` | `EncodeOptions` | `version`, `ecl`, `mask`, `mode` |
| `render?` | `PNGOptions` / `SVGOptions` | `png` → `PNGOptions` · `svg` → `SVGOptions` |

Import the types `QRRequest`, `QRWorkerClient` and `QRWorkerScope` from the worker entry. For a PNG logo, call `loadLogo` on the page and pass its pixels. The worker cannot access the page DOM.

`generate` snapshots input bytes and logo pixels during the call, even for queued jobs and views backed by `SharedArrayBuffer`. It copies only the bytes in each view. Pause concurrent writers during the call. Once it returns, you can reuse the arrays. Only the new PNG output buffer is transferred.

<a name="section-3"></a>

## Bound the queue

`createQRWorker(source, { concurrency: 1, maxQueue: 32 })` → `QRWorkerClient`

- `concurrency` · 1–32. Each worker runs one job. With two or more, pass a factory that creates a fresh Worker per call.
- `maxQueue` · A nonnegative safe integer counting only waiting jobs. With `0`, jobs reject immediately when all workers are busy. The default allows 32 waiting jobs in addition to the active job.

With two workers and eight waiting slots, send at most ten jobs at a time to this dedicated pool. Await `consume` before scheduling the next batch to bound memory use. `Promise.all` preserves input order.

```js
import { createQRWorker } from 'qrcode-universal/worker'

export async function exportBatch(values, consume, signal) {
  const pool = createQRWorker(
    () => new Worker(new URL('./qr.worker.js', import.meta.url), { type: 'module' }),
    { concurrency: 2, maxQueue: 8 },
  )
  try {
    for (let i = 0; i < values.length; i += 10) {
      const results = await Promise.all(values.slice(i, i + 10).map(value =>
        pool.generate({ value, format: 'png', render: { size: 320 } }, signal)
      ))
      await consume(results, i)
    }
  } finally {
    pool.close()
  }
}
```

<a name="section-4"></a>

## Cancellation and shutdown

```js
import { exportBatch } from './batch.js'

const controller = new AbortController()
const timer = setTimeout(() => controller.abort(), 5000)
try {
  await exportBatch(['A', 'B', 'C'], (files, offset) => {
    console.log(offset, files.map(file => file.byteLength))
  }, controller.signal)
} catch (error) {
  if (!controller.signal.aborted || error !== controller.signal.reason) throw error
} finally {
  clearTimeout(timer)
}
```

Save the pool example as `batch.js` for this call. Aborting rejects with `signal.reason`. Waiting jobs leave the queue immediately. An active synchronous encode still occupies its slot until the reply arrives, which the client discards. The signal does not cancel `consume`.

`RangeError` means the queue is full. A QR encoding or rendering failure rejects that job with `QRError`. A worker `error` or `messageerror` closes the entire pool. Calling `close()` rejects outstanding jobs, terminates the supplied workers and prevents reuse. Calling it again is safe.

---

[← Components and SSR](components.md) · [Documentation](../README.md) · [Errors and troubleshooting →](troubleshooting.md)
