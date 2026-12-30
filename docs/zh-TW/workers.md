# 透過 Web Worker 批次產生 QR Code

[文件首頁](../README.zh-TW.md) · [互動範例](https://idigimon.github.io/qrcode-universal/?lang=zh-TW)

[English](../en/workers.md) · [简体中文](../zh-CN/workers.md) · **繁體中文** · [日本語](../ja/workers.md) · [Français](../fr/workers.md) · [Español](../es/workers.md)

**本章目錄**

- [串接兩個模組](#section-1)
- [請求與結果](#section-2)
- [限制並行數量與佇列長度](#section-3)
- [取消與關閉](#section-4)

當批次產圖讓頁面反應變慢時，可使用 `qrcode-universal/worker`。每個瀏覽器專用 Worker 都會呼叫一般的 `encode` 並產生 SVG 或 PNG。單張預覽可直接在主執行緒產生，節省啟動 Worker 的成本。

<a name="section-1"></a>

## 串接兩個模組

在支援打包模組 Worker 的瀏覽器專案（例如 Vite 應用程式）中，將兩個檔案放在同一目錄，透過 HTTP 提供頁面。Worker 模組只註冊一次監聽器。`installQRWorker(self)` 會回傳移除監聽器的函式。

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

## 請求與結果

`client.generate(request, signal?)` → `Promise<PNGBytes>` / `Promise<string>`

| `QRRequest` | 型別 | 說明 |
| --- | --- | --- |
| `value` | `string` / `Uint8Array` | 必填，傳入原始內容。矩陣含有函式，無法複製。 |
| `format` | `'png'` / `'svg'` | 必填，分別回傳 PNG 位元組或 SVG 字串。 |
| `encode?` | `EncodeOptions` | `version`, `ecl`, `mask`, `mode` |
| `render?` | `PNGOptions` / `SVGOptions` | `png` → `PNGOptions` · `svg` → `SVGOptions` |

請從 Worker 入口匯入 `QRRequest`、`QRWorkerClient` 與 `QRWorkerScope` 型別。PNG 需要標誌時，請在頁面呼叫 `loadLogo` 並傳入像素資料。Worker 無法使用頁面的 DOM。

`generate` 會在呼叫時複製輸入位元組和標誌像素。即使工作正在排隊，或檢視使用 `SharedArrayBuffer`，也只複製各檢視範圍內的位元組。呼叫期間請暫停其他執行緒的寫入作業，呼叫傳回後即可重複使用原陣列。只有新產生的 PNG 輸出緩衝區會轉移擁有權。

<a name="section-3"></a>

## 限制並行數量與佇列長度

`createQRWorker(source, { concurrency: 1, maxQueue: 32 })` → `QRWorkerClient`

- `concurrency` · 1–32。每個 Worker 同時只處理一項工作。並行數量大於 1 時要傳入工廠函式，每次都建立新的 Worker。
- `maxQueue` · 非負安全整數，只計算等待中的工作。設為 `0` 時，若所有 Worker 忙碌就會拒絕新請求。預設允許 1 項工作執行、32 項工作等待。

兩個 Worker 加八個等待位置，這個專用池每批最多送出十項工作。等 `consume` 處理完結果再送下一批，可控制記憶體用量。`Promise.all` 會保留輸入順序。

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

## 取消與關閉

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

請先將上方範例存成 `batch.js`。取消時以 `signal.reason` 拒絕請求，等待中的工作會立即出列。已開始的同步編碼仍占用執行位置，完成後用戶端會捨棄結果。訊號不會取消 `consume`。

`RangeError` 表示佇列已滿。編碼或繪製失敗時，該項工作會以 `QRError` 拒絕。Worker 的 `error` 或 `messageerror` 會關閉整個池。`close()` 會拒絕未完成的工作並終止傳入的 Worker。關閉後無法重用，但可重複呼叫關閉方法。

---

[← 元件與伺服器端渲染](components.md) · [文件首頁](../README.zh-TW.md) · [錯誤與疑難排解 →](troubleshooting.md)
