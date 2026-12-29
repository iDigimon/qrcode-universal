# ブラウザーと Node.js の実装例

[ドキュメント](../README.ja.md) · [デモ](https://idigimon.github.io/qrcode-universal/?lang=ja)

[English](../en/recipes.md) · [简体中文](../zh-CN/recipes.md) · [繁體中文](../zh-TW/recipes.md) · **日本語** · [Français](../fr/recipes.md) · [Español](../es/recipes.md)

**この章の内容**

- [1. パッケージをインストールする](#section-1)
- [2. チケットの SVG と PNG を保存する](#section-2)
- [3. HTML ファイルだけで表示する](#section-3)
- [4. ブラウザーアプリでプレビューとダウンロードを実装する](#section-4)
- [5. TypeScript](#section-5)

チケットの URL を例に、まず 1 つの行列から 2 つのファイルを作成します。各例は独立しているので、使いたい環境の節から始められます。

<a name="section-1"></a>

## 1. パッケージをインストールする

```sh
pnpm add qrcode-universal
```

npm を使う場合は `npm install qrcode-universal` を実行します。すべてのサブパスがこのパッケージに含まれます。通常の JavaScript では React、Vue、ネイティブの描画ライブラリは不要です。利用側の Node.js は 16.0.0 以上が必要です。リポジトリのビルドには新しい開発環境を使います。

**ローカルで試す場合**はリポジトリで Node.js 24 を使い、`pnpm install --frozen-lockfile`、`pnpm pack` の順に実行します。別のアプリで `pnpm add /absolute/path/to/qrcode-universal-0.2.0.tgz` を実行してください。パスには実際に出力されたファイルを指定します。

<a name="section-2"></a>

## 2. チケットの SVG と PNG を保存する

書き込み可能なディレクトリに `ticket.mjs` として保存し、`node ticket.mjs` を実行します。CommonJS のプロジェクトでも拡張子 `.mjs` なら ESM を使用できます。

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

**実行結果** · `3 29 byte 296`。29 モジュールに左右 4 モジュールずつの余白を加えると 37 マスです。1 マス 8 ピクセルで 296 × 296 になります。どちらも `https://example.org/t/42` と読み取れます。エンコード中に URL へのアクセスは発生しません。

![ticket.png](../assets/ticket.png)

### CommonJS

`ticket.cjs` として保存し、`node ticket.cjs` を実行します。`require` でも同じ公開パスを使えます。どちらの形式でも PNG の生成は非同期です。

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

## 3. HTML ファイルだけで表示する

`node_modules/qrcode-universal/dist/qrcode-universal.iife.js` を `index.html` と同じ場所にコピーし、次のページを直接開きます。通常のスクリプトはグローバル変数 `QRCodeUniversal` にルートの関数と `loadLogo` を公開します。高度なエンコード、ストリーム、Worker、コンポーネントはモジュールからインポートします。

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

## 4. ブラウザーアプリでプレビューとダウンロードを実装する

パッケージ名の解決には Vite などのバンドラーを使います。296 ピクセルのプレビューと 592 ピクセルのダウンロードに同じ行列を使います。ファイルを `toPNG` で生成するため、CSS や端末のピクセル比は出力サイズに影響しません。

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

型定義は同梱されています。Node.js では `module` と `moduleResolution` を `NodeNext` にします。バンドラーを使う場合は `module: "ESNext"` と `moduleResolution: "Bundler"` が使えます。型は `import type` で読み込みます。ルートと次の例は `lib.dom` なしで動作します。

```ts
import { encode, toPNG } from 'qrcode-universal'
import type { EncodeOptions, Input, PNGBytes, QRMatrix } from 'qrcode-universal'

export async function makeTicket(value: Input, options: EncodeOptions = {}): Promise<PNGBytes> {
  const qr: QRMatrix = encode(value, options)
  return toPNG(qr, { size: (qr.size + 8) * 6 })
}
```

ブラウザー側は DOM 型を使用し、専用 Worker は `WebWorker` 型で別にコンパイルします。Node.js の `Buffer` は `Uint8Array` です。オフセットと長さを保つため、ビューをそのまま渡してください。

---

[ドキュメント](../README.ja.md) · [エンコードと行列 →](encoding.md)
