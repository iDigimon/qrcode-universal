# Web Worker での一括生成

[ドキュメント](../README.ja.md) · [デモ](https://idigimon.github.io/qrcode-universal/?lang=ja)

[English](../en/workers.md) · [简体中文](../zh-CN/workers.md) · [繁體中文](../zh-TW/workers.md) · **日本語** · [Français](../fr/workers.md) · [Español](../es/workers.md)

**この章の内容**

- [2 つのモジュールを接続する](#section-1)
- [リクエストと結果](#section-2)
- [同時実行数とキューの上限](#section-3)
- [キャンセルと終了](#section-4)

大量の画像生成でページの反応が遅くなる場合は `qrcode-universal/worker` を使います。ブラウザーの各専用 Worker が通常の `encode` を実行し、SVG または PNG を生成します。プレビューが 1 枚だけならメインスレッドで処理すると Worker の起動コストを省けます。

<a name="section-1"></a>

## 2 つのモジュールを接続する

Vite など、モジュール Worker をバンドルできるブラウザー向けプロジェクトで、次のファイルを同じディレクトリに置き、HTTP で配信します。Worker 側のリスナーは一度だけ登録します。`installQRWorker(self)` はリスナーを解除する関数を返します。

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

## リクエストと結果

`client.generate(request, signal?)` → `Promise<PNGBytes>` / `Promise<string>`

| `QRRequest` | 型 | 説明 |
| --- | --- | --- |
| `value` | `string` / `Uint8Array` | 必須。元の入力を渡します。行列には関数が含まれ、複製できません。 |
| `format` | `'png'` / `'svg'` | 必須。順に PNG バイト列または SVG 文字列を返します。 |
| `encode?` | `EncodeOptions` | `version`, `ecl`, `mask`, `mode` |
| `render?` | `PNGOptions` / `SVGOptions` | `png` → `PNGOptions` · `svg` → `SVGOptions` |

`QRRequest`、`QRWorkerClient`、`QRWorkerScope` 型は Worker のエントリーから読み込みます。Worker からページの DOM は使えないため、PNG のロゴはページで `loadLogo` を呼び、ピクセルを渡します。

`generate` は呼び出し時に入力バイト列とロゴのピクセルをコピーします。キューに入る場合や `SharedArrayBuffer` を使う場合でも、各ビューの範囲内のバイトだけをコピーします。呼び出し中は他のスレッドからの書き込みを止めてください。呼び出しから戻れば元の配列を再利用できます。所有権を移すのは新たに生成した PNG の出力バッファだけです。

<a name="section-3"></a>

## 同時実行数とキューの上限

`createQRWorker(source, { concurrency: 1, maxQueue: 32 })` → `QRWorkerClient`

- `concurrency` · 1～32。各 Worker は一度に 1 件を処理します。2 以上の場合は呼び出すたびに新しい Worker を返す関数を指定します。
- `maxQueue` · 待機中の件数だけを数える非負の安全な整数です。`0` の場合、すべての Worker が処理中なら新規リクエストは即座に拒否されます。既定では実行中 1 件に加えて 32 件まで待機できます。

Worker が 2 つで待機枠が 8 つなら、この専用プールに一度に送るのは 10 件までです。`consume` が完了してから次のバッチを送るとメモリ使用量を抑えられます。`Promise.all` は入力順を保ちます。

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

## キャンセルと終了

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

前のプールの例を `batch.js` として保存して呼び出します。中止時は `signal.reason` で拒否され、待機中の処理はすぐにキューから外れます。実行中の同期処理は応答するまで枠を使い続け、返った結果は破棄されます。`consume` は自動的には中止されません。

キューが満杯なら `RangeError`、個々のエンコードや描画の失敗なら `QRError` になります。Worker の `error` または `messageerror` はプール全体を閉じます。`close()` は未完了の処理を拒否し、渡された Worker を終了します。再利用はできませんが、再度閉じても問題ありません。

---

[← コンポーネントと SSR](components.md) · [ドキュメント](../README.ja.md) · [エラーと対処法 →](troubleshooting.md)
