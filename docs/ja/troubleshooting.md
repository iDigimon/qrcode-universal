# エラーの処理とトラブルシューティング

[ドキュメント](../README.ja.md) · [デモ](https://idigimon.github.io/qrcode-universal/?lang=ja)

[English](../en/troubleshooting.md) · [简体中文](../zh-CN/troubleshooting.md) · [繁體中文](../zh-TW/troubleshooting.md) · **日本語** · [Français](../fr/troubleshooting.md) · [Español](../es/troubleshooting.md)

**この章の内容**

- [どの時点でエラーを捕捉するか](#section-1)
- [エラーコード一覧](#section-2)
- [ロゴが重なった場合の対処](#section-3)
- [表示できても読み取れない場合](#section-4)
- [組み込み時の問題](#section-5)

<a name="section-1"></a>

## どの時点でエラーを捕捉するか

- `encode`、`encodeOptimized`、`encodeKanji`、`toSVG`、`getSVGParts`、`drawCanvas`、`createQRWorker` は同期的に例外を投げることがあります。
- `toPNG`、`loadLogo`、`client.generate` は `try` の中で `await` します。`toPNGStream` は初回の読み取り時に検証するため、`for await` ループ全体または `await pipeline(...)` を囲みます。
- 判定には `QRError.code` を使います。メッセージは変更される場合があります。TypeScript の `QRErrorCode` は下記 9 種のユニオン型です。想定外のエラーは再スローします。

<a name="section-2"></a>

## エラーコード一覧

| `code` | 確認点と対処 |
| --- | --- |
| `INVALID_INPUT` | 空データ、不正なサロゲート、未対応のバイト列、無効な行列を確認します。入力には空でない文字列か `Uint8Array`、描画には元の行列を渡します。 |
| `INVALID_OPTION` | 型、指定モード、色、ロゴの URL と画素数を確認します。既定値から 1 項目ずつ戻します。 |
| `DATA_TOO_LONG` | `version` の固定を外します。文字列なら `encodeOptimized` を試し、内容を短くするか誤り訂正レベルを見直します。画像サイズを増やしても容量は増えません。 |
| `INVALID_SIZE` | 既定の余白では最低 `qr.size + 8` ピクセルが必要です。指定サイズと倍率適用後の Canvas の辺長をいずれも 4096 以内にします。 |
| `CANVAS_UNAVAILABLE` | `getContext('2d')` と描画機能を確認します。転送済みの Canvas が使えない場合は新しい描画面、SVG、PNG を試します。 |
| `PNG_ENCODE_FAILED` | 不完全な出力を破棄し、`compression: 'store'` でネイティブ圧縮を使わずに一度再試行します。大きな画像ではメモリも確認します。 |
| `LOGO_LOAD_FAILED` | URL、CORS、中止状態、実行環境を確認します。サーバーではデコード済みの画素を渡します。コンポーネントでは `logo-error` または `onLogoError` を使います。 |
| `LOGO_OVERLAP` | ロゴか背景板が範囲外か予約領域にあります。移動、縮小、削除してください。誤り訂正レベルを上げても検査は有効です。 |
| `SVG_ID_REQUIRED` | グラデーションや角丸クリップには空白でない安定した `idPrefix` を指定し、同一文書の各 SVG に異なる値を使います。 |

<a name="section-3"></a>

## ロゴが重なった場合の対処

バージョン 7 の中央には位置合わせパターンがあります。この例では意図的に重なりを検出させ、データ、バージョン、誤り訂正レベルを保持したままロゴを外して再試行します。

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

## 表示できても読み取れない場合

1. ロゴなしの白黒 PNG を `size: (qr.size + 8) * 8` と既定の余白で生成し、拡大縮小する前に元画像を読み取ります。
2. 読み取った内容を入力と照合し、先頭のゼロ、空白、Unicode、改行も確認します。バイナリは生バイトを取得できるデコーダーで 1 バイトずつ比較します。
3. スタイルを一つずつ戻します。透明部分の下地も含め、最も明るいグラデーションと背景のコントラストを確認します。切り抜きや印刷時も四辺の余白を残します。
4. 最終出力を実際の表示・印刷サイズで、利用する端末と照明の下で確認します。画像ファイルを復号できても印刷物をカメラで読めるとは限りません。

<a name="section-5"></a>

## 組み込み時の問題

**`ERR_PACKAGE_PATH_NOT_EXPORTED`** · `qrcode-universal/png` などの公開パスを使います。通常のスクリプトなら IIFE ファイルをコピーします。`qrcode-universal/dist/...` は公開パスではありません。

**`RangeError`** · 呼び出し元を確認します。`qr.get(x, y)` の座標は 0 から `qr.size - 1` までの整数です。Worker のキューが満杯なら空きを待ちます。Worker の終了やファイルシステムのエラーにも固有の型があります。

**SSR** · マウント前の Canvas は既定で空のプレースホルダーです。初回から表示するなら `ssr="svg"` を使います。JSON では行列の `get` が失われるため、サーバーからはシリアライズ可能な入力を渡します。ID を固定し、色だけの変更では行列を再利用します。

---

[← Web Worker](workers.md) · [ドキュメント](../README.ja.md)
