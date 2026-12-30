# Vue と React のコンポーネント

[ドキュメント](../README.ja.md) · [デモ](https://idigimon.github.io/qrcode-universal/?lang=ja)

[English](../en/components.md) · [简体中文](../zh-CN/components.md) · [繁體中文](../zh-TW/components.md) · **日本語** · [Français](../fr/components.md) · [Español](../es/components.md)

**この章の内容**

- [インストールとインポートパス](#section-1)
- [Vue 2 でのローカル登録](#section-2)
- [Vue 3 での SVG プレビュー](#section-3)
- [React でのマトリックスの再利用](#section-4)
- [共通の props と型](#section-5)
- [Canvas 専用の props](#section-6)
- [マトリックスの共有と入力の更新](#section-7)
- [ロゴの読み込みと非同期エラー](#section-8)
- [サーバーサイドレンダリングとハイドレーション](#section-9)
- [アクセシビリティとトラブルシューティング](#section-10)

JavaScript の読み込み前から QR コードを表示するには、サーバーで `QRCodeSVG` をレンダリングして SVG をページに埋め込みます。ブラウザーでデータやスタイルの変更に合わせてビットマップを描き直すには `QRCodeCanvas` が使えます。どちらも同じ入力とスタイル設定を受け付けます。

<a name="section-1"></a>

## インストールとインポートパス

次のいずれかのフレームワークを使用しているアプリケーションに、パッケージをインストールします。

```sh
pnpm add qrcode-universal
```

| フレームワーク | 対応するピア依存関係のバージョン | インポートパス |
| --- | --- | --- |
| Vue 2 | `^2.7.16` | `qrcode-universal/vue2` |
| Vue 3 | `^3.2.0` | `qrcode-universal/vue3` / `qrcode-universal/vue` |
| React | `^18.0.0` / `^19.0.0` | `qrcode-universal/react` |

両コンポーネントとも名前付きエクスポートです。Vue と React は任意のピア依存関係で、パッケージのルートからは読み込まれません。Vue 2 では `/vue2` を使います。Vue 3 の 2 つのパスは同じモジュールを参照します。React の Web 向けサンプルには、バージョンの合う `react-dom` も必要です。

<a name="section-2"></a>

## Vue 2 でのローカル登録

Vue 2.7.16 の単一ファイルコンポーネントでは、インポートしたコンポーネントを `components` に登録します。数値は `:size` でバインドしてください。`size="296"` と書くと文字列が渡ります。

```vue
<template>
  <section>
    <QRCodeSVG :value="url" :size="296" ecl="H" label="Event registration" />
    <a :href="url">Register for the event</a>
  </section>
</template>

<script>
import { QRCodeSVG } from 'qrcode-universal/vue2'

export default {
  components: { QRCodeSVG },
  props: { url: { type: String, default: 'https://example.org/' } },
}
</script>
```

<a name="section-3"></a>

## Vue 3 での SVG プレビュー

Vue 3 と React のサンプル用に、サイトの `/mark.svg` で小さな画像を配信してください。Vue テンプレートでは、JavaScript のキャメルケースの props を `:id-prefix`、`:pixel-ratio`、`:path2-d` のように指定できます。このサンプルを同じページで複数回使う場合は、インスタンスごとに異なる接頭辞を渡します。

```vue
<script setup>
import { ref } from 'vue'
import { QRCodeCanvas } from 'qrcode-universal/vue3'

defineProps({ idPrefix: { type: String, default: 'checkout-qr' } })
const logo = ref({ src: '/mark.svg', width: 3, borderRadius: 1 })
const gradient = { type: 'linear', startColor: '#153057', endColor: '#005948' }
</script>

<template>
  <QRCodeCanvas
    value="https://example.org/" ecl="H" :size="296" ssr="svg"
    :id-prefix="idPrefix" :gradient="gradient" :logo="logo"
    label="Open checkout" @logo-error="logo = undefined"
  />
</template>
```

<a name="section-4"></a>

## React でのマトリックスの再利用

JSX 対応のプロジェクトで、以下のコードを `Ticket.jsx` として保存します。`useId()` で SVG の接頭辞を取得し、`useMemo` でロゴが変わっても同じマトリックスを再利用します。React Server Components を使う環境では、クライアントコンポーネント内でマトリックスを作成してください。

```jsx
'use client'

import React, { useId, useMemo, useState } from 'react'
import { encode } from 'qrcode-universal'
import { QRCodeCanvas } from 'qrcode-universal/react'

export default function Ticket({ url = 'https://example.org/' }) {
  const id = useId()
  const qr = useMemo(() => encode(url, { ecl: 'H' }), [url])
  const [logo, setLogo] = useState({ src: '/mark.svg', width: 3, borderRadius: 1 })

  return (
    <QRCodeCanvas
      value={qr} size={296} ssr="svg" idPrefix={id}
      logo={logo} label="Open ticket" onLogoError={() => setLogo(undefined)}
    />
  )
}
```

<a name="section-5"></a>

## 共通の props と型

各フレームワークのエントリーポイントは `QRCodeSVGProps` と `QRCodeCanvasProps` をエクスポートします。props の型はコンポーネントと同じパスから、共通のデータ型はパッケージのルートからインポートします。

```ts
import type { QRCodeSVGProps, QRCodeCanvasProps } from 'qrcode-universal/react'
import type { QRMatrix, Gradient, LogoOptions, LogoPixels, QRError } from 'qrcode-universal'
```

| プロパティ | 型 | 動作 |
| --- | --- | --- |
| `value` | `string`, `Uint8Array`, `QRMatrix` | 必須。空でない文字列、空でないバイト列、またはエンコード済みのマトリックスを渡します。 |
| `ecl` | `Ecl` | `L`、`M`（デフォルト）、`Q`、`H` のいずれかです。ロゴを使う場合はまず `H` を試してください。 |
| `version` | `number` | 1～40 の整数です。省略時はデータが収まる最小のバージョンを選びます。 |
| `mode` | `'auto'`, `Mode` | `auto`（デフォルト）、`numeric`、`alphanumeric`、`byte` のいずれかです。バイト列の場合は `auto` または `byte` を使います。 |
| `mask` | `'auto'`, `Mask` | `auto`（デフォルト）はすべてのマスクを比較します。0～7 の整数を指定すると固定できます。 |
| `size` | `number` | 余白を含む一辺の長さを CSS ピクセルで指定します。1～4096 の整数で、デフォルトは 256 です。 |
| `margin` | `number` | 各辺の余白（クワイエットゾーン）をモジュール数で指定します。整数で、デフォルトと最小値はともに 4 です。 |
| `dark`, `light` | `Color` | 6 桁の 16 進 RGB 色です。デフォルトはそれぞれ `#000000` と `#ffffff` です。`light` には `transparent` も使えます。 |
| `gradient` | `Gradient` | 前景色を上書きします。`type` に `linear` または `radial` を指定し、`startColor` と `endColor` を渡します。 |
| `logo` | `LogoOptions<LogoPixels \| string>` | 任意の画像と配置設定です。詳細は後述のロゴの節をご覧ください。 |
| `idPrefix` | `string` | SVG の参照用に、再描画しても変わらず、ページ内で一意になる接頭辞を指定します。Canvas のプレビューを含め、SVG でグラデーションや角丸のクリッピングを使うときは必須です。 |
| `label` | `string` | アクセシブルネームです。省略時や空文字列の場合は `QR code` を使います。 |

<a name="section-6"></a>

## Canvas 専用の props

| プロパティ | 型 | 動作 |
| --- | --- | --- |
| `ssr` | `'placeholder' \| 'svg'` | `placeholder`（デフォルト）は表示領域を確保します。`svg` は最初の描画が終わるまで読み取り可能なプレビューを表示します。 |
| `pixelRatio` | `number` | 正の有限値です。デフォルトでは描画時にブラウザーのデバイスピクセル比を取得し、取得できない場合は 1 を使います。 |
| `path2D` | `'auto' \| 'off' \| (() => RectPath)` | `auto`（デフォルト）は Path2D を自動検出します。`off` は連続するモジュールを長方形として描画します。ファクトリー関数を渡す場合は、`rect(x, y, width, height)` を持つ新しい互換パスを毎回返してください。 |

Canvas 内部のビットマップの幅は `Math.round(size * pixelRatio)` です。`qr.size + 2 * margin` 個のモジュールが収まり、かつ 4096 ピクセル以内である必要があります。幅 296 CSS ピクセルでピクセル比が 2 なら、ビットマップの幅は 592 ピクセルです。独自のパスファクトリーは同じ関数参照を保つと、色だけを変更した際にパスを再利用できます。

<a name="section-7"></a>

## マトリックスの共有と入力の更新

同じ `QRMatrix` を複数のコンポーネントや描画関数に渡せます。マトリックスを渡すときは `version`、`ecl`、`mode`、`mask` を省略してください。マトリックスと同じ値を指定しても `INVALID_OPTION` が発生します。モードを混在させる場合や漢字モードを使う場合は、先に `/advanced` でエンコードします。

```js
import { encodeOptimized } from 'qrcode-universal/advanced'
import { toPNG } from 'qrcode-universal/png'

const qr = encodeOptimized('01234567890x01234567890', { ecl: 'H' })
const png = await toPNG(qr, { size: 592 })
```

Vue では `:value="qr"`、JSX では `value={qr}` で渡します。データやエンコード設定が変わったらマトリックスを再計算します。バイト配列やネストしたスタイルオブジェクトは更新時に新しいものに置き換えてください。Vue の算出プロパティや React の `useMemo` を使えば、色だけを変更したときの再エンコードを防げます。

<a name="section-8"></a>

## ロゴの読み込みと非同期エラー

`logo.src` には相対パス、HTTPS の URL、またはデコード済みの `LogoPixels` を指定します。ピクセルデータの `width` と `height` はそれぞれ 1～4096 ピクセルです。`data` は行間にパディングを入れずに並べた RGBA8（非乗算アルファ）の `Uint8Array` または `Uint8ClampedArray` です。以下の配置設定の単位は QR コードのモジュールです。

- `width` と `height` は正の整数です。片方だけ指定すると、もう片方にも同じ値を使います。省略時は QR コードの大きさに応じて正方形のサイズを決めます。`x` と `y` はマトリックス内の左上座標で、デフォルトでは中央に配置します。
- `excavate` はデフォルトで `true` です。ロゴの下に背景を敷き、上下左右に `padding`（デフォルトは 1）を確保します。`borderRadius` はデフォルトで 0、最大値は短辺の半分です。
- `crossOrigin` には `anonymous` または `use-credentials` を指定できます。Canvas のデフォルトは `anonymous` です。別オリジンの画像を使うには、画像サーバー側でピクセルの読み取りを許可する必要があります。

`QRCodeSVG` はピクセルデータを PNG として埋め込みます。URL を渡すと SSR 時にも `<image>` を出力します。ハイドレーション前の読み込みエラーも検出できるよう、マウント時に最初の URL を再確認します。失敗するとロゴとその背景、クリップパスを削除します。`src` または `crossOrigin` を変更すると再試行できます。

Canvas は画像の読み込み中も完全な QR コードを表示します。`src` と `crossOrigin` が同じなら、進行中のリクエストまたはデコード済みのピクセルを再利用し、最新のスタイルを適用します。読み込みに失敗してもコードは表示されたままで、スタイルを変更しても再試行しません。再試行するには URL か CORS モードを変更するか、ロゴを外して再度指定するか、コンポーネントを再マウントします。URL の変更時やアンマウント時には処理中のリクエストを取り消します。

Vue のテンプレートでは `@logo-error="handleError"`、React と Vue 3 の TSX では `onLogoError={handleError}` を使います。ハンドラーには `QRError` が渡り、通常のエラーコードは `LOGO_LOAD_FAILED` です。同期的な検証エラーにはフレームワーク標準のエラー処理を使います。`LOGO_OVERLAP` が発生したら、予約領域に重ならないようロゴと背景を移動、縮小または削除してください。

<a name="section-9"></a>

## サーバーサイドレンダリングとハイドレーション

`QRCodeSVG` はサーバーで SVG の DOM 要素を生成します。Canvas はデフォルトで指定サイズの空のキャンバスを出力し、マウントまでエンコードを行いません。親でマトリックスを事前に作成すると、その分のエンコード処理は発生します。`ssr="svg"` の場合、最初はラッパー内に SVG が表示され、Canvas は非表示です。ロゴが読み込み中でも、クライアント側の最初の描画が終わるとプレビューが Canvas に切り替わります。

サーバーとクライアントの初回レンダリングでは、入力、サイズ、設定、コンポーネントの順序、ID を一致させます。接頭辞に時刻や乱数を使わないでください。`QRMatrix.get` メソッドは JSON で保持できないため、シリアライズ可能なデータだけを渡し、各環境でマトリックスを再作成します。先ほどの React の例をサーバーのエントリーポイントで次のように描画します。

```jsx
import React from 'react'
import { renderToString } from 'react-dom/server'
import Ticket from './Ticket.jsx'

const html = renderToString(<Ticket />, { identifierPrefix: 'event-' })
// Insert html into <div id="ticket"></div> in the server response.
```

ブラウザーのエントリーポイントでは同じ要素をハイドレートします。React のルートが 1 ページに複数ある場合は、それぞれ異なる `identifierPrefix` を割り当て、ルートごとにサーバーとクライアントで同じ値を使用します。

```jsx
import React from 'react'
import { hydrateRoot } from 'react-dom/client'
import Ticket from './Ticket.jsx'

hydrateRoot(document.getElementById('ticket'), <Ticket />, {
  identifierPrefix: 'event-',
})
```

Vue 3 では両側で `createSSRApp` を呼び出し、サーバーで `renderToString`、クライアントで `app.mount(host)` を使います。Vue 2 では `vue-server-renderer` のバージョンを Vue に合わせ、サーバーが描画したルート要素にマウントします。項目 ID と表示位置を組み合わせるなどして、安定した `idPrefix` を親から渡します。

<a name="section-10"></a>

## アクセシビリティとトラブルシューティング

- 画像には `role="img"` と `aria-label` が設定されます。`label` に操作の目的を書き、同じ操作ができるテキストリンクやボタンも用意します。ラベルに機密情報を含めないでください。画像をスキャンできる人なら誰でもその内容を読み取れます。
- `SVG_ID_REQUIRED` はグラデーションやクリッピングに有効な接頭辞がないことを示します。同じ接頭辞を使い回すと別の画像が同じ SVG 定義を参照することがあります。
- `INVALID_SIZE` の場合は余白、マトリックスのサイズ、デバイスピクセル比を確認します。`DATA_TOO_LONG` の場合は入力を短くするかバージョンの固定を解除します。最終的な配色とロゴで実機の読み取りを確認してください。

---

[← 描画とスタイル](rendering.md) · [ドキュメント](../README.ja.md) · [Web Worker →](workers.md)
