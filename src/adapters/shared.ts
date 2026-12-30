import { encode } from '../core/index.js'
import { svgChildren, type SVGNode } from '../internal/svg-tree.js'
import { getSVGParts } from '../render/svg.js'
import {
  QRError, type CanvasOptions, type EncodeOptions, type Input, type QRMatrix,
  type SVGOptions,
} from '../types.js'

export interface QRCodeSVGProps extends EncodeOptions, SVGOptions {
  value: Input | QRMatrix
  label?: string
}

export interface QRCodeCanvasProps extends QRCodeSVGProps {
  pixelRatio?: number
  path2D?: CanvasOptions['path2D']
  ssr?: 'placeholder' | 'svg'
}

// Capture only the encoding inputs. A placeholder must not trigger SSR encoding.
export function lazyMatrix({ value, version, ecl, mode, mask }: QRCodeSVGProps) {
  let matrix: QRMatrix | undefined
  return () => {
    if (matrix) return matrix
    if (value && typeof value === 'object' && 'get' in value && typeof value.get === 'function') {
      if ([version, ecl, mode, mask].some(option => option !== undefined)) {
        throw new QRError('INVALID_OPTION', 'A QR matrix already has encoding options')
      }
      matrix = value
    } else {
      matrix = encode(value as Input, { version, ecl, mode, mask })
    }
    return matrix
  }
}

export function accessibleName(props: QRCodeSVGProps) {
  return props.label || 'QR code'
}

export function canvasSize({ ssr, size = 256 }: QRCodeCanvasProps) {
  if (ssr !== undefined && ssr !== 'svg' && ssr !== 'placeholder') {
    throw new QRError('INVALID_OPTION', 'Invalid Canvas SSR mode')
  }
  if (!Number.isInteger(size) || size < 1 || size > 4096) {
    throw new QRError('INVALID_SIZE', 'Invalid canvas size')
  }
  return size
}

export function svgTree(qr: QRMatrix, props: QRCodeSVGProps, hideLogo = false): SVGNode {
  const parts = getSVGParts(qr, hideLogo ? { ...props, logo: undefined } : props)
  const { size } = parts
  return {
    tag: 'svg',
    attrs: {
      xmlns: 'http://www.w3.org/2000/svg', width: size, height: size,
      viewBox: `0 0 ${size} ${size}`, role: 'img', 'aria-label': accessibleName(props),
    },
    children: svgChildren(parts),
  }
}

export function logoError() {
  return new QRError('LOGO_LOAD_FAILED', 'Could not load logo')
}

// A URL may have failed before hydration attached the image listener. Replace
// only that image on mount so the browser reports its result to the component.
export function imageKey(node: SVGNode, mounted: boolean) {
  return (mounted ? 'mounted:' : 'initial:') + (node.attrs.crossorigin ?? '') + ':' + node.attrs.href
}
