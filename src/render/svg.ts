import { layout } from '../internal/layout.js'
import { forEachDarkRun } from '../internal/runs.js'
import { svgChildren, type SVGNode } from '../internal/svg-tree.js'
import { encodeLogoPNG } from '../png/encode.js'
import { QRError, type QRMatrix, type SVGOptions, type Color, type Gradient } from '../types.js'

export type { SVGOptions, Color, Gradient, LogoOptions, LogoPixels } from '../types.js'

export interface SVGParts {
  size: number
  origin: number
  scale: number
  dark: Color
  light: Color | 'transparent'
  d: string
  gradient?: Gradient & { id: string; modules: number }
  logo?: {
    href: string
    x: number
    y: number
    width: number
    height: number
    borderRadius: number
    clipId?: string
    crossOrigin?: 'anonymous' | 'use-credentials'
    plate?: { x: number; y: number; width: number; height: number; fill: Color }
  }
}

function idBase(prefix: string | undefined): string {
  if (typeof prefix !== 'string' || !prefix.trim() || /[\uD800-\uDFFF]/u.test(prefix)) {
    throw new QRError('SVG_ID_REQUIRED', 'Provide a stable idPrefix for gradients and clipped logos.')
  }
  return 'qr-' + Array.from(new TextEncoder().encode(prefix), b => b.toString(16).padStart(2, '0')).join('')
}

function dataURL(bytes: Uint8Array): string {
  // Keep calls below the argument limit and split only on whole base64 triples.
  const step = 3 * 8192
  let url = 'data:image/png;base64,'
  for (let i = 0; i < bytes.length; i += step) {
    url += btoa(String.fromCharCode(...bytes.subarray(i, i + step)))
  }
  return url
}

export function getSVGParts(qr: QRMatrix, options: SVGOptions = {}): SVGParts {
  const { size, origin, scale, dark, light, gradient, logo } = layout(qr, options, 1, true)
  const id = gradient || logo?.borderRadius ? idBase(options.idPrefix) : ''
  const runs: string[] = []
  forEachDarkRun(qr, (x, y, length) => runs.push(`M${x} ${y}.5h${length}`))
  const result: SVGParts = { size, origin, scale, dark, light, d: runs.join('') }
  if (gradient) result.gradient = { ...gradient, id: id + '-fg', modules: qr.size }
  if (logo) {
    const { src, ...box } = logo
    result.logo = { ...box, href: typeof src === 'string' ? src : dataURL(encodeLogoPNG(src)) }
    if (logo.borderRadius) result.logo.clipId = id + '-clip'
  }
  return result
}

function serialize({ tag, attrs, children }: SVGNode): string {
  let start = '<' + tag
  for (const [name, value] of Object.entries(attrs)) {
    const escaped = String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;')
      .replace(/</g, '&lt;').replace(/>/g, '&gt;')
    start += ` ${name}="${escaped}"`
  }
  return children ? `${start}>${children.map(serialize).join('')}</${tag}>` : start + '/>'
}

export function toSVG(qr: QRMatrix, options?: SVGOptions): string {
  const parts = getSVGParts(qr, options)
  const { size } = parts
  return serialize({
    tag: 'svg', attrs: { xmlns: 'http://www.w3.org/2000/svg', width: size, height: size,
      viewBox: `0 0 ${size} ${size}` },
    children: svgChildren(parts),
  })
}
