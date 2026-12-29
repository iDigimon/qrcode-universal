import type { QRCodeCanvasProps as Props } from './shared.js'

// Vue 2 and Vue 3 share these prop constructors. Do not import either runtime
// here: each framework entry must resolve only its own host.
function prop<K extends keyof Props>(type: unknown) {
  return type as () => NonNullable<Props[K]>
}

export const svgProps = {
  value: { type: prop<'value'>([String, Uint8Array, Object]), required: true as const },
  version: Number,
  ecl: prop<'ecl'>(String),
  mode: prop<'mode'>(String),
  mask: prop<'mask'>([String, Number]),
  size: Number,
  margin: Number,
  dark: prop<'dark'>(String),
  light: prop<'light'>(String),
  gradient: prop<'gradient'>(Object),
  logo: prop<'logo'>(Object),
  idPrefix: String,
  label: String,
}

export const canvasProps = {
  ...svgProps,
  ssr: prop<'ssr'>(String),
  path2D: prop<'path2D'>([String, Function]),
  pixelRatio: Number,
}
