import { createElement, useEffect, useMemo, useState, type ReactElement } from 'react'
import type { SVGNode } from '../../internal/svg-tree.js'
import type { QRError } from '../../types.js'
import { imageKey, lazyMatrix, logoError, svgTree, type QRCodeSVGProps as SVGProps } from '../shared.js'

export interface QRCodeSVGProps extends SVGProps {
  onLogoError?: (error: QRError) => void
}

export function useMatrix(props: SVGProps) {
  const { value, version, ecl, mask, mode } = props
  return useMemo(() => lazyMatrix({ value, version, ecl, mask, mode }),
    [value, version, ecl, mask, mode])
}

const reactNames: Record<string, string> = {
  'stroke-linecap': 'strokeLinecap', 'stroke-width': 'strokeWidth',
  'stop-color': 'stopColor', 'clip-path': 'clipPath',
  'shape-rendering': 'shapeRendering', crossorigin: 'crossOrigin',
}

function renderNode(node: SVGNode, mounted: boolean, onError: () => void): ReactElement {
  const props: Record<string, unknown> = {}
  for (const [name, value] of Object.entries(node.attrs)) {
    props[reactNames[name] ?? name] = value
  }
  if (node.tag === 'image') {
    props.key = imageKey(node, mounted)
    props.onError = onError
  }
  const children = node.children?.map(child => renderNode(child, mounted, onError)) ?? []
  return createElement(node.tag, props, ...children)
}

export function QRCodeSVG(props: QRCodeSVGProps): ReactElement {
  const matrix = useMatrix(props)
  const [failed, setFailed] = useState<SVGProps['logo']>()
  const { logo } = props
  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    if (typeof logo?.src === 'string') setMounted(true)
  }, [])
  const hideLogo = !!failed && failed.src === logo?.src && failed.crossOrigin === logo?.crossOrigin
  if (failed && !hideLogo) setFailed(undefined)
  return renderNode(svgTree(matrix(), props, hideLogo), mounted, () => {
    setFailed(logo)
    props.onLogoError?.(logoError())
  })
}
