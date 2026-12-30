export type Input = string | Uint8Array
export type Ecl = 'L' | 'M' | 'Q' | 'H'
export type Mask = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7
export type Mode = 'numeric' | 'alphanumeric' | 'byte'
export type Color = `#${string}`  // Checked at runtime for six hexadecimal digits.
export type QRErrorCode =
  | 'INVALID_INPUT' | 'INVALID_OPTION' | 'DATA_TOO_LONG'
  | 'INVALID_SIZE' | 'CANVAS_UNAVAILABLE' | 'PNG_ENCODE_FAILED'
  | 'LOGO_LOAD_FAILED' | 'LOGO_OVERLAP' | 'SVG_ID_REQUIRED'
export class QRError extends Error {
  constructor(readonly code: QRErrorCode, message: string) {
    super(message)
    this.name = 'QRError'
  }
}

export interface EncodeOptions {
  version?: number
  ecl?: Ecl
  mode?: 'auto' | Mode
  mask?: 'auto' | Mask
}

export interface QRMatrix {
  readonly version: number
  readonly size: number
  readonly ecl: Ecl
  readonly mask: Mask
  readonly mode: Mode | 'kanji' | 'mixed'
  readonly get: (x: number, y: number) => boolean
}

export interface Gradient {
  type: 'linear' | 'radial'
  startColor: Color
  endColor: Color
}
export interface LogoPixels {
  width: number
  height: number
  data: Uint8Array | Uint8ClampedArray  // Tightly packed RGBA8 rows with straight alpha.
}
export interface LogoPlacementOptions {
  width?: number     // Size, position, padding and corner radius are measured in modules.
  height?: number
  x?: number
  y?: number
  excavate?: boolean
  padding?: number
  borderRadius?: number
}
export interface LogoOptions<Source = LogoPixels> extends LogoPlacementOptions {
  src: Source
  crossOrigin?: 'anonymous' | 'use-credentials'
}
export interface RenderOptions<Source = LogoPixels> {
  size?: number
  margin?: number
  dark?: Color
  light?: Color | 'transparent'
  gradient?: Gradient
  logo?: LogoOptions<Source>
}
export interface SVGOptions extends RenderOptions<LogoPixels | string> {
  idPrefix?: string
}
export interface PNGOptions extends RenderOptions {
  compression?: 'auto' | 'store'
}
/** Output always owns an ordinary ArrayBuffer, so it can be passed straight to Blob. */
export type PNGBytes = Uint8Array & { readonly buffer: ArrayBuffer }
export interface RectPath {
  rect(x: number, y: number, w: number, h: number): void
}
export interface CanvasOptions extends RenderOptions {
  pixelRatio?: number
  path2D?: 'auto' | 'off' | (() => RectPath)
}

// Keep the root entry usable in Node.js projects without lib.dom.
export interface CanvasSurface {
  width: number
  height: number
  getContext(kind: '2d'): {
    fillStyle: unknown
    fillRect(x: number, y: number, w: number, h: number): void
  } | null
}
