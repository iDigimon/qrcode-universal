# 用 Web Worker 批量生成二维码

[文档首页](../README.zh-CN.md) · [在线示例](https://idigimon.github.io/qrcode-universal/?lang=zh-CN)

[English](../en/workers.md) · **简体中文** · [繁體中文](../zh-TW/workers.md) · [日本語](../ja/workers.md) · [Français](../fr/workers.md) · [Español](../es/workers.md)

**本章目录**

- [连接两个模块](#section-1)
- [请求与结果](#section-2)
- [限制并发与队列长度](#section-3)
- [取消与关闭](#section-4)

批量生成图片导致页面卡顿时，可使用 `qrcode-universal/worker`。每个浏览器专用 Worker 调用普通的 `encode` 并渲染 SVG 或 PNG。单张预览可直接在主线程生成，省去启动 Worker 的成本。

<a name="section-1"></a>

## 连接两个模块

在支持模块 Worker 打包的浏览器项目中（如 Vite 应用），把这两个文件放在同一目录，通过 HTTP 启动应用。Worker 模块只安装一次监听器。`installQRWorker(self)` 返回可移除监听器的函数。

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

## 请求与结果

`client.generate(request, signal?)` → `Promise<PNGBytes>` / `Promise<string>`

| `QRRequest` | 类型 | 说明 |
| --- | --- | --- |
| `value` | `string` / `Uint8Array` | 必填，传原始内容。矩阵带有函数，无法克隆。 |
| `format` | `'png'` / `'svg'` | 必填，分别返回 PNG 字节或 SVG 字符串。 |
| `encode?` | `EncodeOptions` | `version`, `ecl`, `mask`, `mode` |
| `render?` | `PNGOptions` / `SVGOptions` | `png` → `PNGOptions` · `svg` → `SVGOptions` |

从 Worker 入口导入 `QRRequest`、`QRWorkerClient` 和 `QRWorkerScope` 类型。PNG 使用 Logo 时，在页面中调用 `loadLogo` 并传入像素数据。Worker 无法访问页面 DOM。

`generate` 在调用时复制输入字节和 Logo 像素，即使任务正在排队，或视图使用 `SharedArrayBuffer`，也只复制各视图范围内的字节。调用期间请暂停其他线程的写入操作，调用返回后即可复用原数组。只有新生成的 PNG 输出缓冲区会被转移。

<a name="section-3"></a>

## 限制并发与队列长度

`createQRWorker(source, { concurrency: 1, maxQueue: 32 })` → `QRWorkerClient`

- `concurrency` · 1–32。每个 Worker 同时处理一个任务。并发数大于 1 时要传入工厂函数，每次返回新的 Worker。
- `maxQueue` · 非负安全整数，只统计等待任务。设为 `0` 时，所有 Worker 忙碌就会拒绝新请求。默认允许 1 个任务执行、32 个任务等待。

两个 Worker 加八个等待位置，这个独占池每批最多提交十个任务。等 `consume` 处理完结果再提交下一批，可以限制内存占用。`Promise.all` 保持输入顺序。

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

## 取消与关闭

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

将上面的池示例保存为 `batch.js` 再调用。取消时以 `signal.reason` 拒绝请求。等待任务立即出队。已开始的同步编码仍占用位置，返回后客户端丢弃结果。信号不会取消 `consume`。

`RangeError` 表示队列已满。编码或渲染失败时，当前任务以 `QRError` 拒绝。Worker 的 `error` 或 `messageerror` 会关闭整个池。`close()` 会拒绝未完成任务并终止传入的 Worker，关闭后不能复用，可以重复调用。

---

[← 组件与服务端渲染](components.md) · [文档首页](../README.zh-CN.md) · [错误与排查 →](troubleshooting.md)
