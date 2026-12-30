# データを QR コードの行列に変換する

[ドキュメント](../README.ja.md) · [デモ](https://idigimon.github.io/qrcode-universal/?lang=ja)

[English](../en/encoding.md) · [简体中文](../zh-CN/encoding.md) · [繁體中文](../zh-TW/encoding.md) · **日本語** · [Français](../fr/encoding.md) · [Español](../es/encoding.md)

**この章の内容**

- [API とオプション](#section-1)
- [文字列、バイト列、モードの選択](#section-2)
- [UTF-8 と ECI 26](#section-3)
- [容量、誤り訂正レベル、マスク](#section-4)
- [行列の読み取りとサイズの計算](#section-5)
- [異なる文字種が混ざった入力の最適化](#section-6)
- [QR 漢字モードの指定](#section-7)
- [エラー処理](#section-8)

`encode(value, options?)` はモデル 2 の QR コードを 1 個生成します。処理は同期的で、DOM は不要です。出力形式、色、ピクセル寸法だけを変更する場合は、返された行列を再利用できます。

```js
import { encode, toSVG, toPNG } from 'qrcode-universal'

const qr = encode('https://example.org/', { ecl: 'H' })
console.log(qr.version, qr.size, qr.mode) // 3 29 'byte'
const svg = toSVG(qr, { size: 296 })
const png = await toPNG(qr, { size: 592 })
```

<a name="section-1"></a>

## API とオプション

`encode` はパッケージのルートまたは `qrcode-universal/core` からインポートできます。コアは `QRError` と、`Input`、`EncodeOptions`、`Mode`、`Ecl`、`Mask`、`QRMatrix`、`QRErrorCode` の各型も公開しています。3 つのエンコード関数はいずれも `QRMatrix` を返します。

| `EncodeOptions` の項目 | 指定できる値 | 既定値 |
| --- | --- | --- |
| `version` | 1～40 の整数 | 省略時はデータが収まる最小の型番 |
| `ecl` | `Ecl` 型の `'L'`、`'M'`、`'Q'`、`'H'` | `'M'` |
| `mode` | `'auto'` または `Mode` 型の `'numeric'`、`'alphanumeric'`、`'byte'` | `'auto'` |
| `mask` | `'auto'` または `Mask` 型の 0～7 の整数 | `'auto'` |

`/advanced` は `encodeOptimized(text, options?)`、`encodeKanji(text, options?)`、型 `AdvancedOptions = Omit<EncodeOptions, 'mode'>` を公開しています。どちらの関数も入力は文字列に限られます。`mode` プロパティを渡すと、`mode: 'auto'` でもエラーになります。

`encodeOptimized` で使う公開型 `OptimizeOptions` は `AdvancedOptions` を拡張し、`kanji?: boolean` を追加したものです。既定値は `true` です。

```ts
import { encode, type EncodeOptions, type Input, type QRMatrix } from 'qrcode-universal/core'
import { encodeOptimized, type OptimizeOptions } from 'qrcode-universal/advanced'

const value: Input = '00042'
const options: EncodeOptions = { ecl: 'M', mode: 'numeric', mask: 'auto' }
const qr: QRMatrix = encode(value, options)
const advanced: OptimizeOptions = { ecl: 'M', version: 1 }
const compact: QRMatrix = encodeOptimized('01234567890x01234567890', advanced)
```

<a name="section-2"></a>

## 文字列、バイト列、モードの選択

`Input` には空でない `string` または `Uint8Array` を指定します。先頭のゼロが重要な識別子は文字列で渡してください。空白、大文字と小文字の区別、Unicode の正規化形式はそのまま保持されます。対になっていない UTF-16 サロゲートは使用できません。

`mode: 'auto'` では、`encode` が入力全体を 1 つのデータセグメントとして扱い、次の順序でモードを選びます。

1. **数字モード**は ASCII の数字 `0–9` だけを扱います。
2. **英数字モード**は ASCII の数字、英大文字 `A–Z`、半角スペース、`$%*+-./:` を扱います。
3. **バイトモード**はその他の文字列を UTF-8 に変換します。任意のバイト列も扱えます。

モードを指定する場合は、入力全体をそのモードで表現できる必要があります。バイナリ入力では `'auto'` と `'byte'` だけが使えます。Node.js の `Buffer` は `Uint8Array` として渡せます。コピーされるのは渡したビュー内のバイトだけです。`ArrayBuffer`、`DataView`、その他の型付き配列は、必要なバイトオフセットと長さを指定して `Uint8Array` に変換してください。

```js
import { encode } from 'qrcode-universal/core'

console.log(encode('00042').mode) // numeric
console.log(encode('ORDER-042').mode) // alphanumeric
console.log(encode('Order-042').mode) // byte
console.log(encode('00042', { mode: 'byte' }).mode) // byte

const frame = Uint8Array.of(99, 0, 255, 1, 99)
const qr = encode(frame.subarray(1, 4)) // Encodes 0, 255, 1
frame.fill(0) // The matrix is unchanged.
```

<a name="section-3"></a>

## UTF-8 と ECI 26

バイトモードで ASCII 以外の文字を含む文字列を渡すと、UTF-8 を示す 12 ビットの ECI 26 が追加されます。ASCII だけの文字列や生のバイト列には付きません。既定の誤り訂正レベル M では、型番 1 に生のデータが 14 バイト入ります。次の例では、同じバイト列に ECI を加えると型番 2 が必要です。

```js
import { encode } from 'qrcode-universal/core'

const text = '二维码🚀a'
const bytes = new TextEncoder().encode(text)
console.log(bytes.length) // 14
console.log(encode(text).version) // 2
console.log(encode(bytes).version) // 1
```

読み取り側に UTF-8 を明示するには文字列を渡してください。バイナリプロトコルを検証するときは、復号したバイト列を直接比較します。リーダーが推定する文字セットによって表示が変わるためです。

<a name="section-4"></a>

## 容量、誤り訂正レベル、マスク

`version` を指定すると型番が固定されます。より大きい型番も許容する場合は省略してください。L、M、Q、H の順に誤り訂正能力が上がり、データに使える容量が減ります。容量に余裕があっても、指定したレベルは維持されます。ロゴを入れる場合はまず H を試し、実際に使うサイズで完成画像を読み取ってください。

| 単一セグメント | L | M | Q | H |
| --- | ---: | ---: | ---: | ---: |
| 型番 1、ECI なしのバイト数 | 17 | 14 | 11 | 7 |

型番 40-L での単一セグメントの上限は、数字 7,089 桁、QR 英数字 4,296 文字、ECI なしのデータ 2,953 バイト、漢字モード 1,817 文字です。セグメントの追加ヘッダーや ECI も容量を使うので、JavaScript の文字列長だけでは型番を判断できません。

自動マスクでは 8 種類の候補を評価し、ペナルティーが最小のものを選びます。同点の場合は番号が小さいものを優先します。テストデータを再現するときにはマスクを固定できます。マスクを変えても容量は増えません。

```js
import { encode } from 'qrcode-universal/core'

const bytes = new Uint8Array(15)
console.log(encode(bytes).version) // 2
console.log(encode(bytes, { version: 1, ecl: 'L' }).version) // 1
console.log(encode('hello1').mask, encode('hello2').mask) // 2 0
console.log(encode('hello1', { mask: 5 }).mask) // 5
```

<a name="section-5"></a>

## 行列の読み取りとサイズの計算

凍結された `QRMatrix` は実際に選択した `version`、`ecl`、`mask`、`mode`、`size` を公開します。一辺のセル数は `17 + 4 × version` で、余白を除いて 21～177 セルです。`get(x, y)` は暗いセルで `true` を返します。左上を原点とし、列番号は右へ、行番号は下へ増加します。どちらの座標も 0 から `size - 1` までの整数で指定します。

```js
import { encode, toSVG } from 'qrcode-universal'

const qr = encode('ORDER-042')
const row = Array.from({ length: qr.size }, (_, x) => qr.get(x, 0))
console.log(row[0], row[1]) // true true
const margin = 4
const size = (qr.size + 2 * margin) * 8
console.log(size) // 232
const svg = toSVG(qr, { size, margin })
```

1 セルを 8 ピクセルで描く場合は、四辺それぞれに少なくとも 4 セル分の明るい余白を加えてから 8 倍します。型番 1 では一辺が `(21 + 8) × 8 = 232` ピクセルになります。描画時には整数倍で拡大したグリッドが中央に配置され、出力の一辺は物理ピクセルで最大 4,096 です。ピクセル数を増やしてもデータ容量は変わりません。JSON では `get` を保存できないため、元のデータとオプションを渡して受信側で再度エンコードしてください。

<a name="section-6"></a>

## 異なる文字種が混ざった入力の最適化

`encodeOptimized` は動的計画法を使い、データ、セグメントヘッダー、ECI の合計ビット数を最小にします。数字、英数字、UTF-8 バイト、利用可能な漢字モードの組み合わせを比較します。文字数を表すフィールドの幅が型番 10 と 27 で変わるため、該当する型番グループごとに計算します。

```js
import { encode } from 'qrcode-universal/core'
import { encodeOptimized } from 'qrcode-universal/advanced'

const text = '01234567890x01234567890'
const plain = encode(text)
const compact = encodeOptimized(text)
console.log(plain.mode, plain.version) // byte 2
console.log(compact.mode, compact.version) // mixed 1
console.log(encodeOptimized('東京①～', { kanji: false }).mode) // byte
```

小文字の `x` があると、通常のエンコーダーは入力全体を 1 つのバイトセグメントにします。中央の 1 バイトを 2 つの数字セグメントで挟めば合計 122 ビットで済み、型番 1-M に収まります。データセグメントが複数あれば `mode` は `'mixed'`、1 つなら実際のモードになります。ECI 26 は ASCII 以外の文字を含む最初のバイトセグメントの前に 1 回だけ入ります。

一部の Shift_JIS 文字はリーダーによって読み取り結果が異なります。`encodeOptimized` は既定で `①` などの拡張文字や `～` などの対応が異なる記号を UTF-8 でエンコードします。`kanji: false` を指定すると漢字モードを使わずに、数字と英数字のセグメントを最適化できます。UTF-8 ではより大きな型番が必要になる場合があります。

<a name="section-7"></a>

## QR 漢字モードの指定

`encodeKanji` は対象文字を 1 文字あたり 13 ビットで格納します。実行環境が `TextDecoder('shift_jis')` に対応し、各文字が QR 漢字モードの 2 バイト範囲 `0x8140–0x9FFC` または `0xE040–0xEBBF` に対応している必要があります。一部の仮名や記号も対象です。ASCII、半角カタカナ、絵文字は使えません。

```js
import { encodeKanji } from 'qrcode-universal/advanced'

const qr = encodeKanji('東京カタカナ', { ecl: 'Q' })
console.log(qr.mode, qr.version) // kanji 1
```

異なる文字種が混在する場合や、実行環境が Shift_JIS に対応していない場合は `encodeOptimized` を使ってください。利用できない漢字モードの候補を除外し、Unicode 文字列を UTF-8 でエンコードできます。

`encodeKanji` は実行環境で利用できる対応表全体を使います。拡張文字や対応が異なる記号を含む場合は、実際に使うリーダーで読み取り結果を確認してください。

<a name="section-8"></a>

## エラー処理

エンコードの例外は同期的に発生します。`QRError` を捕捉したら、メッセージの文面に依存せず `error.code` で判定してください。

| エラー | 対処法 |
| --- | --- |
| `INVALID_INPUT` | 空の入力、不正な Unicode、未対応の入力型、漢字モードで表せない文字がないか確認します。 |
| `INVALID_OPTION` | オプションの型、範囲、大文字と小文字、指定モードと入力の組み合わせを確認します。`encodeKanji` では Shift_JIS 対応も確認します。 |
| `DATA_TOO_LONG` | より大きな型番を許容できる場合は固定を解除します。文字列の分割を最適化するか、内容を短くする方法もあります。 |
| `RangeError` | `get(x, y)` の座標を行列内に収めてください。これは JavaScript 標準の例外です。 |

```js
import { encode, QRError } from 'qrcode-universal/core'

function preferVersionOne(value) {
  try {
    return encode(value, { version: 1, ecl: 'M' })
  } catch (error) {
    if (!(error instanceof QRError) || error.code !== 'DATA_TOO_LONG') throw error
    return encode(value, { ecl: 'M' })
  }
}

console.log(preferVersionOne(new Uint8Array(15)).version) // 2
```

再試行でもレベル M を維持し、ほかの例外はそのまま呼び出し元に渡します。レベル M の最大容量を超える場合は、2 回目の呼び出しも例外を投げます。

---

[← ブラウザーと Node.js](recipes.md) · [ドキュメント](../README.ja.md) · [描画とスタイル →](rendering.md)
