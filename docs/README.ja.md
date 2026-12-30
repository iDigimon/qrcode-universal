# qrcode-universal · 使い方

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · **日本語** · [Français](README.fr.md) · [Español](README.es.md)

ブラウザーと Node.js で使える QR コード生成ライブラリです。一度エンコードしたマトリックスを使い回して、SVG や PNG を生成したり、Canvas に描画したりできます。Vue 2、Vue 3、React のコンポーネントにもそのまま渡せます。UTF-8 テキストとバイナリデータに対応し、モデル 2 の全 40 バージョン、4 段階の誤り訂正レベル、8 種類のマスクパターンをサポートします。JavaScript 単体で使う場合、実行時に外部ライブラリは必要ありません。

[デモのトップページ](https://idigimon.github.io/qrcode-universal/)では、ブラウザーの優先言語に合わせて表示が切り替わります。対応する言語がない場合は英語で表示されます。手動で選んだ言語はこの端末に保存されます。「自動」を選ぶとブラウザーの設定に戻ります。

[デモ](https://idigimon.github.io/qrcode-universal/?lang=ja)

| 目的 | ガイド |
| --- | --- |
| 最初のコードを生成し、チケットの保存、通常のスクリプト、TypeScript を試す | [ブラウザーと Node.js](ja/recipes.md) |
| モードを選択し、容量を調べてモジュールを読み取る | [エンコードと行列](ja/encoding.md) |
| サイズ、PNG ストリーム、グラデーション、ロゴ、Path2D を設定する | [描画とスタイル](ja/rendering.md) |
| Vue 2、Vue 3、React で SSR とハイドレーションを使う | [コンポーネントと SSR](ja/components.md) |
| 一括生成、キューの制限、処理の中止を実装する | [Web Worker](ja/workers.md) |
| エラーや読み取り不良の原因を調べる | [エラーと対処法](ja/troubleshooting.md) |

## インストール

```sh
pnpm add qrcode-universal
```

**Node.js 16.0.0 以降**で ESM と CommonJS の両方を利用できます。Node.js 16 で PNG を生成すると、JavaScript で非圧縮ブロックを書き出すため、ネイティブ圧縮を利用できる環境よりファイルが大きくなることがあります。

## ソースから実行する

開発環境には Node.js 24 と pnpm 12 を推奨します。リポジトリの `packageManager` と `pnpm-lock.yaml` で開発ツールと依存パッケージのバージョンを固定しています。

```sh
pnpm install --frozen-lockfile
pnpm example:browser
```

Vite が表示する URL を開くと、グラデーション、ロゴ、誤り訂正レベルを変更できます。3 種類のプレビューを切り替えたり、画像をダウンロードしたりできます。

中央のロゴを有効にすると、画像の相対パスまたは HTTPS URL を指定できます。幅、高さ、角丸の半径、余白は QR コードのモジュール単位で設定します。下地を非表示にすると、余白も無効になります。クロスオリジンモードの既定値は `anonymous` です。別のオリジンから画像を読み込むには、画像サーバー側で CORS による許可が必要です。

`pnpm example:node` は `examples/output/` に SVG、通常の PNG、ストリームで書き出した PNG を保存します。ローカルのビルドを別のプロジェクトで試すには、まず `pnpm pack` でパッケージを作成し、利用先で `pnpm add /path/to/qrcode-universal-1.0.0.tgz` を実行します。レジストリへの公開は不要です。

## 1 つのマトリックスから 3 形式に出力する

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

Node.js では DOM やネイティブの画像処理ライブラリを使わずに、ファイルへ直接書き込めます。

```js
import { writeFile } from 'node:fs/promises'
import { encode } from 'qrcode-universal/core'
import { toPNG } from 'qrcode-universal/png'

const matrix = encode('こんにちは、世界！🚀')
await writeFile('hello.png', await toPNG(matrix))
```

CommonJS では `const { encode, toSVG } = require('qrcode-universal')` と書けます。ビルドツールを使わない場合は、パッケージ内の `dist/qrcode-universal.iife.js` を HTML ファイルと同じディレクトリにコピーし、`<script src="./qrcode-universal.iife.js"></script>` で読み込みます。グローバル変数 `QRCodeUniversal` から各 API を呼び出せます。

## インポートパス

すべてのパスが同じパッケージに含まれ、ESM、CommonJS、TypeScript に対応します。ルートからインポートしてもフレームワークは読み込まれません。アプリケーションには実際に使う Vue または React だけをインストールしてください。

| パス | 主なエクスポート |
| --- | --- |
| `qrcode-universal` | `encode`、`toSVG`、`toPNG`、`drawCanvas`、`checkLogoPlacement`、`LogoPlacementOptions`、`QRError`、共通の型 |
| `qrcode-universal/core` | `encode`、`QRError`、エンコード関連の型 |
| `qrcode-universal/advanced` | `encodeOptimized` は複数のモードを組み合わせて自動分割、`encodeKanji` は漢字モードを指定してエンコード |
| `qrcode-universal/svg` | `toSVG`、`getSVGParts` |
| `qrcode-universal/png` | `toPNG`、`toPNGStream` |
| `qrcode-universal/canvas` | `drawCanvas` |
| `qrcode-universal/browser` | `loadLogo` |
| `qrcode-universal/worker` | `createQRWorker`、`installQRWorker` |
| `qrcode-universal/vue2` | Vue 2.7.16 用の `QRCodeSVG`、`QRCodeCanvas` |
| `qrcode-universal/vue3`、`qrcode-universal/vue` | Vue 3.2 以降で使える同名のコンポーネント。両方のパスが同じモジュールを参照 |
| `qrcode-universal/react` | React 18、19 用の同名のコンポーネント |

### コンポーネント

```vue
<script setup>
import { QRCodeSVG } from 'qrcode-universal/vue3'
</script>

<template>
  <QRCodeSVG value="https://example.org/" ecl="H" :size="296" label="イベント申し込み" />
</template>
```

```jsx
import { QRCodeCanvas } from 'qrcode-universal/react'

export function Ticket({ url }) {
  return <QRCodeCanvas value={url} size={296} ssr="svg" label="イベント申し込み" />
}
```

Vue 2 では `qrcode-universal/vue2` からインポートし、利用側の `components` オプションにローカル登録してください。どのフレームワークでも、テキスト、バイト列、エンコード済みのマトリックスを渡せます。マトリックスを渡す場合はエンコードオプションを省略します。

サーバーサイドレンダリング（SSR）には SVG を推奨します。Canvas はデフォルトではクライアント側でのみ描画します。`ssr="svg"` を指定すると、Canvas の描画が終わるまで、初期画面に読み取り可能な SVG が表示されます。

`QRCodeSVG` はサーバー側で出力する HTML に外部ロゴの URL を残し、マウント時に再確認してハイドレーション前の読み込み失敗を検出します。Canvas はスタイルを変更しても、進行中のリクエストや読み込み済みの画像を再利用し、失敗したリクエストは再試行しません。失敗後に再試行するには、`src` か `crossOrigin` を変更するか、ロゴを一度外して戻すか、コンポーネントを再マウントします。エラーは React と Vue 3 の TSX では `onLogoError`、Vue のテンプレートでは `logo-error` で処理します。

### スタイルとロゴ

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

SVG でグラデーションや角丸のクリッピングを使う場合、再描画しても変わらず、ページ内で一意になる `idPrefix` を指定してください。SVG とコンポーネントでは、同一サイト内の相対パスまたは HTTPS の画像 URL を指定できます。オフラインでも使える画像を出力するには、デコード済みの RGBA8 ピクセルデータを `{ width, height, data }` の形式で渡します。Node.js ではアプリケーション側でピクセルデータを用意してください。ライブラリが自動でネットワークに接続することはありません。

画像の読み込み前に `checkLogoPlacement` でロゴと背景の配置をモジュール単位で確認できます。背景の余白は上下左右に各 1 モジュールがデフォルトです。バージョン 1 で `x` と `y` を省略し、背景に余白を付けると、中央のロゴの既定サイズは 1 × 1 モジュールになります。指定したサイズは自動縮小されません。予約領域に重なると `LOGO_OVERLAP` が発生します。バージョン 7 は中央に位置合わせパターンがあるため、ロゴを移動または削除してください。誤り訂正レベル H を使い、グラデーションの両端と背景のコントラストを十分に確保して、実機で読み取りを確認してください。

### エンコードと描画のオプション

- `encode` のデフォルトは `ecl: 'M'` です。内容に応じて数字、英数字、バイトのいずれかのモードで 1 つのセグメントにエンコードし、データが収まる最小のバージョンを選び、すべてのマスクを比較します。`version` は 1～40、`mask` は 0～7 の範囲で指定できます。ASCII 以外の文字を含むテキストには UTF-8 と ECI 26 を使います。バイト列はそのままエンコードします。
- `encodeOptimized` は動的計画法でセグメントの分割を決めます。`①` などの Shift_JIS 拡張文字や `～` などの対応があいまいな記号には UTF-8 を使います。`kanji: false` を指定すると、数字と英数字の最適化を維持したまま漢字モードを無効にできます。Shift_JIS 非対応の環境では自動で漢字モードを除外し、`encodeKanji` を呼ぶとエラーになります。
- `size` のデフォルトは余白（クワイエットゾーン）を含めて 256 ピクセルです。`margin` は最低 4 モジュール、画像の一辺は最大 4096 ピクセルです。デフォルトの前景色は黒、背景色は白です。`dark` と `light` は 6 桁の 16 進 RGB で指定し、`light` には `transparent` も使えます。
- `toPNG` は常に Promise を返します。標準では実行環境の圧縮機能を使い、利用できなければ JavaScript で処理します。`compression: 'store'` を指定すると、常に非圧縮ブロックを使います。`toPNGStream` が返す非同期イテレーターは Node.js の `pipeline` に直接渡せます。
- `toPNG` は呼び出し時に、`toPNGStream` は最初の `next()` 呼び出し時にロゴのピクセルデータを読み取ります。その後は元のデータを再利用できます。
- `drawCanvas` の `pixelRatio` はデフォルトで 1 です。フレームワークのコンポーネントは、マウント後にデバイスのピクセル比を取得します。`path2D` は標準で自動検出されます。`'off'` で無効にするか、互換性のあるパスを返すファクトリー関数を渡せます。Node.js で描画する場合は、互換性のある 2D Canvas を用意してください。
- エンコードや描画のエラーは `QRError.code` で判別できます。容量超過は `DATA_TOO_LONG`、描画領域の不足は `INVALID_SIZE`、SVG の参照に必要な ID 接頭辞の指定漏れは `SVG_ID_REQUIRED` です。非同期処理のエラーは Promise またはイテレーターを通じて通知されます。

### モードの混在と PNG のストリーム出力

長い数字列とほかの文字が混在する場合は、専用の `/advanced` からインポートしてデータ量を減らせます。次の文字列を 1 つのバイトセグメントでエンコードするとバージョン 2 が必要ですが、数字、バイト、数字の 3 セグメントに自動分割するとバージョン 1 に収まります。どちらもデフォルトの誤り訂正レベル M を使用します。

```js
import { createWriteStream } from 'node:fs'
import { pipeline } from 'node:stream/promises'
import { encodeOptimized } from 'qrcode-universal/advanced'
import { toPNGStream } from 'qrcode-universal/png'

const qr = encodeOptimized('01234567890x01234567890')
await pipeline(toPNGStream(qr, { size: 580 }), createWriteStream('ticket.png'))
```

ブラウザーで複数の QR コードをまとめて生成するには、`qrcode-universal/worker` を使います。専用の Worker ファイルで `installQRWorker(self)` を実行し、メインスレッドで Worker のインスタンスを `createQRWorker` に渡します。`client.generate({ value, format: 'png' }, signal)` は PNG のバイト列を返します。`'svg'` を選ぶと文字列が返ります。処理が終わったら `client.close()` でスレッドを終了します。

`generate` は入力とロゴのピクセルデータについて、各ビューの範囲内のバイトだけをコピーします。`SharedArrayBuffer` のビューも対象です。呼び出し中は他のスレッドからの書き込みを停止してください。

## サンプルと動作確認

リポジトリの `examples/` には、ビルド後に直接開ける `vanilla.html`、対話型デモ、Node.js でのファイル出力、Web Worker の処理キュー、React の JSX、Vue 2 と Vue 3 の単一ファイルコンポーネントが含まれます。

```sh
pnpm typecheck
pnpm test
pnpm test:coverage
pnpm exec playwright install chromium firefox webkit
pnpm test:browser
pnpm test:pack
pnpm bench
```

`pnpm test:coverage` は Node.js のカバレッジレポートを `coverage/lcov.info` に出力します。

ブラウザーテストでは対話型デモ、IIFE、Worker に加え、3 つのフレームワークで SSR 後のハイドレーションと更新後の QR コードの読み取りを確認します。

インストールテストでは 6 つの一時プロジェクトに同じアーカイブをインストールするため、パッケージレジストリへのアクセスが必要です。`pnpm test:pack --browser` では React 18 と Vue 3.2 の SSR、ハイドレーション、更新も Chromium で確認します。`pnpm test:pack --keep` を実行すると、検証済みのアーカイブを `artifacts/` に保存できます。

## ライセンス

MIT ライセンスです。エンコーダーは Project Nayuki の [QR Code generator v1.8.0](https://github.com/nayuki/QR-Code-generator/tree/v1.8.0/typescript-javascript) をベースにしています。元のライセンスは `src/core/vendor/LICENSE` にあり、配布パッケージでは `dist/LICENSE.nayuki` に収録されています。
