import type { SVGParts } from '../render/svg.js'

export interface SVGNode {
  tag: string
  attrs: Record<string, string | number>
  children?: SVGNode[]
}

/** Share the same geometry and references with framework VNodes and string output. */
export function svgChildren(parts: SVGParts): SVGNode[] {
  const { size, origin, scale, dark, light, d, gradient, logo } = parts
  const nodes: SVGNode[] = [], defs: SVGNode[] = []
  if (gradient) {
    const { id, type, modules: n, startColor, endColor } = gradient
    const coords: SVGNode['attrs'] = type === 'linear' ? { x1: 0, y1: 0, x2: n, y2: n } :
      { cx: n / 2, cy: n / 2, r: n / 2 }
    defs.push({
      tag: type + 'Gradient',
      attrs: { id, gradientUnits: 'userSpaceOnUse', ...coords },
      children: [
        { tag: 'stop', attrs: { offset: 0, 'stop-color': startColor } },
        { tag: 'stop', attrs: { offset: 1, 'stop-color': endColor } },
      ],
    })
  }
  if (logo?.clipId) {
    const { x, y, width, height, borderRadius: rx } = logo
    defs.push({ tag: 'clipPath', attrs: { id: logo.clipId },
      children: [{ tag: 'rect', attrs: { x, y, width, height, rx } }] })
  }
  if (defs.length) nodes.push({ tag: 'defs', attrs: {}, children: defs })
  if (light !== 'transparent') {
    nodes.push({ tag: 'rect', attrs: { width: size, height: size, fill: light } })
  }
  const transform = `translate(${origin} ${origin}) scale(${scale})`
  nodes.push({ tag: 'path', attrs: {
    transform, d, fill: 'none', stroke: gradient ? `url(#${gradient.id})` : dark,
    'stroke-width': 1, 'stroke-linecap': 'butt', 'shape-rendering': 'crispEdges',
  } })
  if (logo) {
    const { x, y, width, height, href, clipId, plate, crossOrigin } = logo
    if (plate) nodes.push({ tag: 'rect', attrs: { transform, ...plate, 'shape-rendering': 'crispEdges' } })
    const attrs: SVGNode['attrs'] = { transform, x, y, width, height, href, preserveAspectRatio: 'xMidYMid meet' }
    if (clipId) attrs['clip-path'] = `url(#${clipId})`
    if (crossOrigin) attrs.crossorigin = crossOrigin
    nodes.push({ tag: 'image', attrs })
  }
  return nodes
}
