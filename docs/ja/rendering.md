# 描画とスタイル設定

[ドキュメント](../README.ja.md) · [デモ](https://idigimon.github.io/qrcode-universal/?lang=ja)

[English](../en/rendering.md) · [简体中文](../zh-CN/rendering.md) · [繁體中文](../zh-TW/rendering.md) · **日本語** · [Français](../fr/rendering.md) · [Español](../es/rendering.md)

**この章の内容**

- [サイズ、余白、ピクセルの位置合わせ](#section-1)
- [色とグラデーション](#section-2)
- [SVG 文字列と再利用できる描画データ](#section-3)
- [PNG のバイト列とストリーム出力](#section-4)
- [Canvas とデバイスピクセル比](#section-5)
- [ロゴの指定と読み込み](#section-6)
- [ロゴの配置と機能パターンの保護](#section-7)
- [エラーの対処](#section-8)

一度エンコードすると、色やサイズ、出力形式を変えても同じ `QRMatrix` を使い回せます。拡大・縮小には SVG、画像のバイト列が必要な場合は PNG、同じ場所でプレビューを更新する場合は Canvas が適しています。

```js
import { encode, toSVG, toPNG } from 'qrcode-universal'

const qr = encode('https://example.org/', { version: 3, ecl: 'H' })
const style = { size: (qr.size + 8) * 8, margin: 4, dark: '#183c34' }
const svg = toSVG(qr, style)
const png = await toPNG(qr, style)
```

<a name="section-1"></a>

## サイズ、余白、ピクセルの位置合わせ

QR コードを構成する小さな正方形をモジュールと呼びます。`qr.size` は余白（クワイエットゾーン）を除いた一辺のモジュール数です。`size` は余白を含む出力の一辺の長さで、1～4096 の整数を指定します。既定値は 256 です。`margin` は**各辺**の余白をモジュール数で表す整数で、既定値と最小値はともに 4 です。

SVG と PNG では `side` は `size` と同じです。Canvas では `Math.round(size * pixelRatio)` です。各モジュールの一辺を、全体が収まる最大の整数ピクセル数に設定し、コードを中央に配置します。

```text
scale = floor(side / (qr.size + 2 * margin))
origin = floor((side - qr.size * scale) / 2)
```

両側の余白を含めて 1 モジュールあたり最低 1 ピクセルが必要です。`side` の上限は 4096 です。上の例のバージョン 3 は一辺が 29 モジュールです。296 ピクセルで出力する場合、1 モジュールは 8 ピクセルで、原点のオフセットは 32 ピクセルです。257 ピクセルの場合はそれぞれ 6 と 41 です。均等に振り分けられない 1 ピクセルは右端と下端に加わります。

<a name="section-2"></a>

## 色とグラデーション

`dark` の既定値は `#000000`、`light` の既定値は `#ffffff` です。色は `#` に続けて 6 桁の 16 進数で指定します。`light` には `'transparent'` も指定できます。背景を透明にする場合は、実際に表示する面とのコントラストを確認してください。

`gradient` を指定すると前景が単色からグラデーションに変わります。`startColor` と `endColor` の両方を設定します。`'linear'` はコードの左上から右下へ、`'radial'` は中心から外側へ色が変化し、半径がコード幅の半分に達すると終点色になります。どちらも余白は含みません。単色の前景やグラデーションの両端には、不透明な背景と同じ色を指定できません。色が異なっていてもコントラストが十分かどうかは別途確認してください。

<a name="section-3"></a>

## SVG 文字列と再利用できる描画データ

`toSVG` は完全な SVG 文字列を同期的に返します。グラデーションを使う場合やロゴの `borderRadius` が 0 より大きい場合は、空白以外の文字を含む `idPrefix` が必須です。ページ内のインライン SVG ごとに異なる接頭辞を使い、サーバーとクライアントでは同じ値にします。接頭辞の UTF-8 バイト列を 16 進数に変換し、末尾に `-fg` または `-clip` を付けた ID が生成されます。

```js
import { encode } from 'qrcode-universal/core'
import { getSVGParts, toSVG } from 'qrcode-universal/svg'

const qr = encode('https://example.org/', { version: 3, ecl: 'H' })
const options = {
  size: 296,
  gradient: { type: 'linear', startColor: '#192853', endColor: '#6a1c7d' },
  idPrefix: 'ticket-42',
}
const markup = toSVG(qr, options)
const parts = getSVGParts(qr, options)
console.log(parts.scale, parts.origin, parts.gradient.id)
```

`getSVGParts` は独自の SVG ツリーを作成するための座標や参照情報を返します。オプションのフィールドは該当する機能を使う場合に設定されます。

| フィールド | 意味 |
| --- | --- |
| `size`, `origin`, `scale` | 出力の一辺の長さ、左端と上端からのオフセット、1 モジュールあたりのピクセル数。いずれもピクセル単位です。 |
| `dark`, `light` | 正規化された前景色と背景色。 |
| `d` | モジュール座標の水平線分。`fill="none"`、線幅 1 モジュール、線端 `butt` で描画します。 |
| `gradient?` | `type`、`startColor`、`endColor`、生成された `id` と一辺のモジュール数 `modules`。線の色に `url(#…)` を指定します。 |
| `logo?` | `href`、`x`、`y`、`width`、`height`、`borderRadius` のほか、必要に応じて `clipId` と `crossOrigin`。位置と寸法はモジュール単位です。 |
| `logo.plate?` | ロゴの下地となる長方形。`x`、`y`、`width`、`height` はモジュール単位で、`fill` は塗りつぶし色です。 |

背景は出力のピクセル座標で描きます。返された値を `translate(origin origin) scale(scale)` に代入し、パス、ロゴの下地、画像に適用します。`clipId` があれば `url(#…)` でクリップパスを参照します。パスにはロゴの下のモジュールも含まれるので、下地と画像は最後に描画します。

<a name="section-4"></a>

## PNG のバイト列とストリーム出力

`toPNG` は `Promise<PNGBytes>` を返します。結果は独自の `ArrayBuffer` を持つ `Uint8Array` で、`new Blob([bytes], { type: 'image/png' })` にそのまま渡せます。PNG 生成に DOM や Canvas は不要です。単色の場合は 1 ビットのグレースケールまたはインデックスカラー、ロゴやグラデーションがある場合は RGB または RGBA を使います。

```js
import { createWriteStream } from 'node:fs'
import { pipeline } from 'node:stream/promises'
import { encode } from 'qrcode-universal/core'
import { toPNG, toPNGStream } from 'qrcode-universal/png'

const qr = encode('https://example.org/')
const bytes = await toPNG(qr, { size: 512, compression: 'store' })
await pipeline(toPNGStream(qr, { size: 2048 }), createWriteStream('ticket.png'))
```

`compression: 'auto'` は `CompressionStream` と `ReadableStream` の両方が利用できればネイティブの deflate 圧縮を使い、それ以外では JavaScript で非圧縮ブロックを書き出します。`'store'` は常に非圧縮です。ネイティブ圧縮の実行中に障害が発生すると処理は失敗します。

`toPNGStream` は非同期ジェネレーターを返します。最初の読み取り時に引数を検証します。すべてのチャンクを順番に読み取ると 1 枚の PNG が完成します。`for await` ループを途中で抜けると実行中の圧縮がキャンセルされます。エラーや中断で出力が不完全な場合は破棄してください。

別の iframe で作成したロゴのピクセル配列も使えます。`toPNG` は呼び出し時に、`toPNGStream` は最初の `next()` 呼び出し時にピクセルを読み取ります。それぞれの呼び出しから戻った時点で、圧縮の完了を待たずに元の配列を再利用できます。

<a name="section-5"></a>

## Canvas とデバイスピクセル比

`drawCanvas(canvas, qr, options)` は描画バッファーを初期化し、戻り値の型は `void` です。専用の Canvas を用意し、CSS で表示サイズを別に指定します。`pixelRatio` の既定値は 1 で、有限の正数を指定します。次のブラウザー用の例では、バッファーの上限を超えないようにデバイスピクセル比を制限しています。

```js
import { encode, drawCanvas } from 'qrcode-universal'

const canvas = document.createElement('canvas')
document.body.append(canvas)
const size = 296
canvas.style.width = canvas.style.height = size + 'px'
const pixelRatio = Math.min(window.devicePixelRatio || 1, 4096 / size)
drawCanvas(canvas, encode('https://example.org/'), { size, pixelRatio })
```

### Path2D とサーバー側の Canvas

`path2D: 'auto'` は互換性のあるネイティブパスが使えるときに利用し、使えない場合は横に連続した部分を `fillRect` で描画します。常に矩形で描画するには `'off'` を指定します。`rect()` を実装した新しいパスを毎回返すファクトリー関数も渡せます。キャッシュは Canvas ごとに 1 件です。色だけを変える場合は、描画コンテキスト、行列オブジェクト、ファクトリー関数、描画位置と寸法を維持すると同じパスを再利用できます。

Node.js では `pnpm add @napi-rs/canvas` などで互換性のあるライブラリを別途インストールし、そのライブラリのパスコンストラクターを使います。2D コンテキストには `fillRect` と `fillStyle` が必要です。グラデーションには対応する生成メソッドと `addColorStop`、ロゴには `getImageData` と `putImageData` も必要です。

```js
import { createCanvas, Path2D } from '@napi-rs/canvas'
import { encode, drawCanvas } from 'qrcode-universal'

const canvas = createCanvas(1, 1)
const qr = encode('https://example.org/')
const path2D = () => new Path2D()
drawCanvas(canvas, qr, { size: 512, path2D })
drawCanvas(canvas, qr, { size: 512, path2D, dark: '#192853' })
```

<a name="section-6"></a>

## ロゴの指定と読み込み

SVG の `logo.src` には URL またはデコード済みのピクセルを指定できます。URL は外部参照のまま残ります。相対パスまたは認証情報を含まない HTTPS URL を使います。プロトコル相対 URL、HTTP、`data:`、`blob:` は使用できません。PNG と Canvas にはデコード済みのピクセルが必要です。SVG にピクセルを渡すと、オフラインでも使えるように PNG が埋め込まれます。

ブラウザーで次の例を実行するときは、ページと同じディレクトリに `mark.svg` を配置します。`loadLogo` は別の Canvas 上で画像をデコードします。`crossOrigin` の既定値は `'anonymous'` です。認証情報が必要な場合は `'use-credentials'` を指定し、サーバーが CORS でリクエストを許可していることを確認します。`controller.abort()` で読み込みを中止できます。SVG の外部画像では `logo.crossOrigin` が画像要素の属性になります。

`checkLogoPlacement(qr, options?)` と型 `LogoPlacementOptions` は `qrcode-universal` からインポートします。画像の取得やデコードを行わず、枠と下地の配置を同期的に検証します。成功時の戻り値の型は `void` です。失敗時には `QRError` をスローします。エラーコードはマトリックスが無効なら `INVALID_INPUT`、配置の指定が無効なら `INVALID_OPTION`、機能パターンとの重なりや範囲外へのはみ出しがあれば `LOGO_OVERLAP` です。

```js
import { checkLogoPlacement, encode, toPNG, toSVG } from 'qrcode-universal'
import { loadLogo } from 'qrcode-universal/browser'

const qr = encode('https://example.org/', { version: 3, ecl: 'H' })
const placement = { width: 5, padding: 1, borderRadius: 1 }
checkLogoPlacement(qr, placement)

const controller = new AbortController()
const src = await loadLogo('./mark.svg', {
  signal: controller.signal,
  crossOrigin: 'anonymous',
})
const logo = { ...placement, src }

const png = await toPNG(qr, { size: 296, logo })
const svg = toSVG(qr, { size: 296, logo, idPrefix: 'badge-42' })
```

Node.js では `LogoPixels` を直接渡します。元画像の `width` と `height` は**ピクセル単位**で、1～4096 の整数です。`data` は長さがちょうど `4 * width * height` バイトの `Uint8Array` または `Uint8ClampedArray` です。ストレートアルファの RGBA8 形式で、各行を隙間なく並べます。この例では色の異なる 2 ピクセルを指定しています。

```js
import { encode, toSVG } from 'qrcode-universal'

const src = {
  width: 2, height: 1,
  data: Uint8Array.of(25, 40, 83, 255, 106, 28, 125, 255),
}
const qr = encode('https://example.org/', { version: 3, ecl: 'H' })
const svg = toSVG(qr, { size: 296, logo: { src, width: 4, height: 2 } })
```

<a name="section-7"></a>

## ロゴの配置と機能パターンの保護

ロゴの表示枠は**モジュール単位**で指定します。元の縦横比を保ったまま枠内の中央に画像を配置します。

| オプション | 既定値と制約 |
| --- | --- |
| `width`, `height` | 正の整数。一方だけ指定すると両辺が同じ長さになります。指定した寸法は自動縮小されません。両方省略した場合の一辺は `2 * Math.ceil(qr.size / 20) - 1` です。ただし、型番 1 で `x` と `y` を省略し、下地を有効にして `padding` が正の場合は 1 です。 |
| `x`, `y` | 余白を除いたコードの左上を基準とする枠の左上の座標です。既定では中央に配置します。小数も指定できます。 |
| `excavate` | `true` では `light` の色で不透明な下地を描きます。背景が透明なら下地は白です。`false` では余白を無視し、画像を直接重ねます。 |
| `padding` | 各辺の既定値は 1 で、0 以上を指定します。下地はモジュールの境界まで外側に広がります。 |
| `borderRadius` | 既定値は 0 です。0 以上かつ枠の短辺の半分以下で指定します。 |

枠と下地の全体をコード内に収め、明るい部分も含めて機能パターンを避けてください。型番 7 の中央には位置合わせパターンがあるため、1 モジュールのロゴでも中央に置くと重なります。ロゴを移動するか外してください。ロゴを使う場合はまず `ecl: 'H'` を指定し、実際の表示サイズや印刷サイズで読み取りを確認してください。

<a name="section-8"></a>

## エラーの対処

`QRError.code` を確認します。SVG と Canvas は同期的に例外をスローします。`loadLogo` と `toPNG` は `try` ブロック内で `await` し、ストリームの場合はループ全体を `try` で囲みます。

| コード | 確認事項と対処 |
| --- | --- |
| `INVALID_INPUT` | `encode()` が返した行列を指定します。 |
| `INVALID_OPTION` | 色の形式、コントラスト、余白、ピクセル比、圧縮方法、ロゴデータを確認します。 |
| `INVALID_SIZE` | 出力サイズを大きくします。バッファーの一辺が 4096 を超える場合はピクセル比を下げます。 |
| `SVG_ID_REQUIRED` | 安定した一意の `idPrefix` を指定します。 |
| `LOGO_LOAD_FAILED` | ブラウザー API、画像の URL、CORS、キャンセルの有無を確認します。 |
| `LOGO_OVERLAP` | 予約パターンを避けるようにロゴを移動するか、表示領域を縮小します。 |
| `CANVAS_UNAVAILABLE` | 2D コンテキストと、指定したスタイルに必要な操作を確認します。 |
| `PNG_ENCODE_FAILED` | 出力途中のデータを破棄し、必要なら `compression: 'store'` で再試行します。 |

---

[← エンコードと行列](encoding.md) · [ドキュメント](../README.ja.md) · [コンポーネントと SSR →](components.md)
