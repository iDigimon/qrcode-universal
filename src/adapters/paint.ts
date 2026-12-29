import { loadLogo } from '../browser.js'
import { layout } from '../internal/layout.js'
import { drawCanvas } from '../render/canvas.js'
import { QRError, type CanvasOptions, type LogoPixels, type QRMatrix } from '../types.js'
import { logoError, type QRCodeCanvasProps } from './shared.js'

// Each mounted component owns one painter. A replacement draw invalidates the
// pending request even when the image loader cannot interrupt decoding.
export function createPainter() {
  let pending: AbortController | undefined
  let cached: { src: string; crossOrigin: string | undefined; pixels: LogoPixels } | undefined

  function cancel() {
    pending?.abort()
    pending = undefined
  }

  function paint(
    canvas: HTMLCanvasElement,
    matrix: () => QRMatrix,
    props: Omit<QRCodeCanvasProps, 'value'>,
    onLogoError: (error: QRError) => void,
  ) {
    cancel()
    try {
      const qr = matrix()
      const { size, margin, dark, light, gradient, logo, path2D,
        pixelRatio = canvas.ownerDocument.defaultView?.devicePixelRatio || 1 } = props
      const style: CanvasOptions = { size, margin, dark, light, gradient, path2D, pixelRatio }
      const src = logo?.src
      if (cached && (cached.src !== src || cached.crossOrigin !== logo?.crossOrigin)) {
        cached = undefined
      }
      if (!logo || typeof src !== 'string' || cached) {
        if (logo !== undefined) style.logo = { ...logo, src: (cached?.pixels ?? src) as LogoPixels }
        drawCanvas(canvas, qr, style)
        return
      }

      // Never excavate space for a logo until we have its decoded pixels.
      layout(qr, { ...style, logo }, style.pixelRatio, true)
      drawCanvas(canvas, qr, style)
      const request = new AbortController()
      pending = request
      const { crossOrigin } = logo
      loadLogo(src, { crossOrigin, signal: request.signal }).then(
        pixels => {
          if (request !== pending) return
          pending = undefined
          try {
            drawCanvas(canvas, qr, { ...style, logo: { ...logo, src: pixels } })
            cached = { src, crossOrigin, pixels }
          } catch (error) {
            drawCanvas(canvas, qr, style)
            onLogoError(error instanceof QRError ? error : logoError())
          }
        },
        () => {
          if (request !== pending) return
          pending = undefined
          onLogoError(logoError())
        },
      )
    } catch (error) {
      canvas.width = 0
      throw error
    }
  }

  return { paint, cancel }
}
