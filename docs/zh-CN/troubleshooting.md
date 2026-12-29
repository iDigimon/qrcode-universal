# 错误处理与故障排查

[文档首页](../README.zh-CN.md) · [在线示例](https://idigimon.github.io/qrcode-universal/?lang=zh-CN)

[English](../en/troubleshooting.md) · **简体中文** · [繁體中文](../zh-TW/troubleshooting.md) · [日本語](../ja/troubleshooting.md) · [Français](../fr/troubleshooting.md) · [Español](../es/troubleshooting.md)

**本章目录**

- [在正确的阶段捕获错误](#section-1)
- [错误码速查](#section-2)
- [处理 Logo 冲突](#section-3)
- [已生成图片，但无法扫码](#section-4)
- [接入问题](#section-5)

<a name="section-1"></a>

## 在正确的阶段捕获错误

- `encode`、`encodeOptimized`、`encodeKanji`、`toSVG`、`getSVGParts`、`drawCanvas` 和 `createQRWorker` 可同步抛出异常。
- 对 `toPNG`、`loadLogo` 和 `client.generate`，在 `try` 内使用 `await`。`toPNGStream` 第一次读取时才校验参数，应包住整个 `for await` 循环或 `await pipeline(...)`。
- 按 `QRError.code` 判断错误，提示文字可能变化。TypeScript 类型 `QRErrorCode` 是下列九个错误码的联合类型。继续抛出未预期的错误。

<a name="section-2"></a>

## 错误码速查

| `code` | 排查与处理 |
| --- | --- |
| `INVALID_INPUT` | 检查空值、未配对的代理项、不支持的字节视图或无效矩阵。编码时传非空字符串或 `Uint8Array`，渲染时传原矩阵。 |
| `INVALID_OPTION` | 检查选项类型、强制模式、颜色、Logo 地址和像素长度。先用默认值，再逐项恢复。 |
| `DATA_TOO_LONG` | 去掉固定的 `version`。文本可尝试 `encodeOptimized`，仍超限时缩短内容或明确调整纠错级别。放大图片不会增加容量。 |
| `INVALID_SIZE` | 默认静区下至少需要 `qr.size + 8` 像素。请求尺寸与 Canvas 乘像素比并取整后的边长均不得超过 4096。 |
| `CANVAS_UNAVAILABLE` | 检查 `getContext('2d')` 和后端方法。已转移的画布可能无法继续绘制，可换新画布、SVG 或 PNG。 |
| `PNG_ENCODE_FAILED` | 丢弃不完整的数据。使用 `compression: 'store'` 绕过原生压缩重试一次，生成大图时检查内存占用。 |
| `LOGO_LOAD_FAILED` | 检查地址、CORS、取消信号和浏览器环境。服务端传入已解码的像素。组件中监听 `logo-error` 或 `onLogoError`。 |
| `LOGO_OVERLAP` | Logo 或底板越界或触及保留模块。移动、缩小或移除它。提高纠错级别不会跳过此校验。 |
| `SVG_ID_REQUIRED` | 渐变或圆角裁剪需要稳定、非空白的 `idPrefix`。同一文档中的每个 SVG 使用不同的前缀。 |

<a name="section-3"></a>

## 处理 Logo 冲突

版本 7 的中心有校正图案。此示例故意触发重叠检查，随后去掉 Logo 重试，保留原始数据、版本和纠错级别。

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

## 已生成图片，但无法扫码

1. 先生成黑白、无 Logo 的 PNG，使用 `size: (qr.size + 8) * 8` 和默认静区。先扫描未经缩放的原图。
2. 逐字比对扫码结果，注意前导零、空白、Unicode 和换行。二进制内容要使用能返回原始字节的解码器逐字节比较。
3. 逐项恢复样式。检查渐变最浅处与背景的对比度，透明区域还要考虑实际底色。裁剪或打印时保留四边静区。
4. 用目标设备在实际显示或打印尺寸和照明下扫描最终文件。数字图像能解码不代表相机一定能扫出成品。

<a name="section-5"></a>

## 接入问题

**`ERR_PACKAGE_PATH_NOT_EXPORTED`** · 使用 `qrcode-universal/png` 等公开子路径。普通脚本请复制 IIFE 静态文件。`qrcode-universal/dist/...` 不在公开导出列表中。

**`RangeError`** · 先看调用位置。`qr.get(x, y)` 接受 0 至 `qr.size - 1` 的整数；Worker 队列满时应等待空位再提交。Worker 关闭与文件系统错误也有独立的错误类型。

**SSR** · 挂载前 Canvas 默认只占位。首屏需要显示二维码时用 `ssr="svg"`。跨服务端边界传递可序列化的输入，JSON 会丢失矩阵的 `get` 方法。保持 ID 稳定，仅修改颜色时复用矩阵。

---

[← Web Worker](workers.md) · [文档首页](../README.zh-CN.md)
