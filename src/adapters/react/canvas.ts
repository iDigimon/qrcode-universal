import { createElement, useEffect, useRef, useState, type ReactElement } from 'react'
import { accessibleName, canvasSize, type QRCodeCanvasProps as CanvasProps } from '../shared.js'
import { createPainter } from '../paint.js'
import { QRCodeSVG, useMatrix, type QRCodeSVGProps } from './svg.js'

export interface QRCodeCanvasProps extends CanvasProps {
  onLogoError?: QRCodeSVGProps['onLogoError']
}

export function QRCodeCanvas(props: QRCodeCanvasProps): ReactElement {
  const matrix = useMatrix(props)
  const surface = useRef<HTMLCanvasElement>(null)
  const [painter] = useState(createPainter)
  const [ready, setReady] = useState<typeof matrix>()
  const { margin, dark, light, gradient, logo, path2D, pixelRatio, ssr, onLogoError } = props
  const size = canvasSize(props)
  const preview = ssr === 'svg' && !ready
  const style = { width: size, height: size }
  // Keep the layout stable while retiring a previous payload before paint.
  const pending = !!ready && ready !== matrix

  const report = useRef(onLogoError)
  useEffect(() => { report.current = onLogoError }, [onLogoError])
  useEffect(() => painter.cancel, [painter])
  useEffect(() => {
    if (!surface.current) return
    painter.paint(surface.current, matrix, {
      size, margin, dark, light, gradient, logo, path2D, pixelRatio,
    }, error => report.current?.(error))
    setReady(() => matrix)
  }, [matrix, size, margin, dark, light, gradient, logo, path2D, pixelRatio, ssr, painter])

  const canvas = createElement('canvas', {
    ref: surface, width: size, height: size, key: 'canvas',
    style: pending ? { ...style, visibility: 'hidden' } : style,
    role: 'img', 'aria-label': accessibleName(props),
    hidden: preview || undefined, 'aria-hidden': preview || undefined,
  })
  if (ssr !== 'svg') return canvas
  return createElement('span', { style: { ...style, display: 'inline-block' } },
    preview && createElement(QRCodeSVG, {
      value: matrix(), size, margin, dark, light, gradient, logo,
      label: props.label, idPrefix: props.idPrefix,
    }), canvas)
}
