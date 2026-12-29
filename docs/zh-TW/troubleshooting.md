# 錯誤處理與疑難排解

[文件首頁](../README.zh-TW.md) · [互動範例](https://idigimon.github.io/qrcode-universal/?lang=zh-TW)

[English](../en/troubleshooting.md) · [简体中文](../zh-CN/troubleshooting.md) · **繁體中文** · [日本語](../ja/troubleshooting.md) · [Français](../fr/troubleshooting.md) · [Español](../es/troubleshooting.md)

**本章目錄**

- [在正確的階段攔截錯誤](#section-1)
- [錯誤碼速查](#section-2)
- [處理標誌重疊](#section-3)
- [已產生圖片，卻無法掃描](#section-4)
- [整合問題](#section-5)

<a name="section-1"></a>

## 在正確的階段攔截錯誤

- `encode`、`encodeOptimized`、`encodeKanji`、`toSVG`、`getSVGParts`、`drawCanvas` 與 `createQRWorker` 可能同步擲出例外。
- 對 `toPNG`、`loadLogo` 和 `client.generate`，請在 `try` 內使用 `await`。`toPNGStream` 第一次讀取時才驗證參數，應將整個 `for await` 迴圈或 `await pipeline(...)` 放進 `try`。
- 請依 `QRError.code` 判斷，訊息文字可能改變。TypeScript 的 `QRErrorCode` 是以下九個錯誤碼的聯集型別。請繼續拋出非預期的錯誤。

<a name="section-2"></a>

## 錯誤碼速查

| `code` | 檢查與處理方式 |
| --- | --- |
| `INVALID_INPUT` | 檢查空值、未成對的代理碼元、不支援的位元組檢視或無效矩陣。編碼時傳入非空字串或 `Uint8Array`，繪製時傳入原矩陣。 |
| `INVALID_OPTION` | 檢查選項型別、指定模式、顏色、標誌網址與像素長度。先用預設值，再逐項加回。 |
| `DATA_TOO_LONG` | 移除固定的 `version`。文字可試用 `encodeOptimized`，仍超出時縮短內容或調整容錯等級。放大圖片不會增加容量。 |
| `INVALID_SIZE` | 使用預設留白時至少需要 `qr.size + 8` 像素。指定尺寸與 Canvas 乘上像素比再四捨五入的邊長都不得超過 4096。 |
| `CANVAS_UNAVAILABLE` | 檢查 `getContext('2d')` 與繪圖後端。轉移過的畫布可能無法繼續繪製，可改用新畫布、SVG 或 PNG。 |
| `PNG_ENCODE_FAILED` | 捨棄不完整的資料。改用 `compression: 'store'` 略過原生壓縮再試一次，產生大圖時請檢查記憶體用量。 |
| `LOGO_LOAD_FAILED` | 檢查網址、CORS、取消訊號與瀏覽器環境。伺服器端請傳入已解碼的像素。元件中監聽 `logo-error` 或 `onLogoError`。 |
| `LOGO_OVERLAP` | 標誌或底板超出範圍或碰到保留模組。請移動、縮小或移除。提高容錯等級不會略過檢查。 |
| `SVG_ID_REQUIRED` | 漸層或圓角裁切需要穩定且非空白的 `idPrefix`。同一份文件內每個 SVG 使用不同前綴。 |

<a name="section-3"></a>

## 處理標誌重疊

版本 7 的中心有校正圖案。此例特意觸發重疊檢查，再移除標誌重試，保留資料、版本與容錯等級。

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

## 已產生圖片，卻無法掃描

1. 先產生黑白且無標誌的 PNG，使用 `size: (qr.size + 8) * 8` 與預設留白。先掃描未縮放的原圖。
2. 逐字比對掃描結果，注意前導零、空白、Unicode 與換行。二進位內容請使用能輸出原始位元組的解碼器逐一比對。
3. 逐項加回樣式，檢查漸層最淺處與背景的對比，透明區域還要考慮實際底色。裁切或列印時請保留四邊留白。
4. 用目標裝置在實際顯示或列印尺寸及照明下掃描成品。數位影像可解碼不代表相機一定能辨識印刷品。

<a name="section-5"></a>

## 整合問題

**`ERR_PACKAGE_PATH_NOT_EXPORTED`** · 使用 `qrcode-universal/png` 等公開子路徑。一般指令碼請複製 IIFE 靜態檔案。`qrcode-universal/dist/...` 不在公開匯出清單中。

**`RangeError`** · 先看呼叫位置。`qr.get(x, y)` 接受 0 到 `qr.size - 1` 的整數。Worker 佇列已滿時應等候空位再送出。Worker 關閉和檔案系統錯誤也有各自的錯誤型別。

**SSR** · 掛載前 Canvas 預設只保留空間。若需首屏顯示，使用 `ssr="svg"`。請傳遞可序列化的輸入，因為 JSON 會遺失矩陣的 `get` 方法。保持 ID 穩定，只改顏色時重用矩陣。

---

[← Web Worker](workers.md) · [文件首頁](../README.zh-TW.md)
