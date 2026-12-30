import { loadLogo } from '../browser.js'
import { layout } from '../internal/layout.js'
import { drawCanvas } from '../render/canvas.js'
import { QRError, type CanvasOptions, type LogoOptions, type LogoPixels, type QRMatrix } from '../types.js'
import { logoError, type QRCodeCanvasProps } from './shared.js'

type Source = Pick<LogoOptions<string>, 'src' | 'crossOrigin'>
type Finish = (pixels?: LogoPixels) => void
type Resource = Source & (
  | { state: 'pending'; controller: AbortController; finish: Finish }
  | { state: 'ready'; pixels: LogoPixels }
  | { state: 'failed' }
)

// Keep one URL resource per mounted canvas. While a URL is pending, only the
// latest valid frame can paint its pixels. Failed sources wait for a change.
export function createPainter() {
  let resource: Resource | undefined

  function cancel() {
    if (resource?.state === 'pending') resource.controller.abort()
    resource = undefined
  }

  function load(source: Source, finish: Finish) {
    const controller = new AbortController()
    const request = { ...source, state: 'pending' as const, controller, finish }
    resource = request
    function complete(pixels?: LogoPixels) {
      if (resource === request) request.finish(pixels)
    }
    loadLogo(source.src, { crossOrigin: source.crossOrigin, signal: controller.signal })
      .then(complete, () => complete())
  }

  function paint(
    canvas: HTMLCanvasElement,
    matrix: () => QRMatrix,
    props: Omit<QRCodeCanvasProps, 'value'>,
    onLogoError: (error: QRError) => void,
  ) {
    try {
      const qr = matrix()
      const { size, margin, dark, light, gradient, logo, path2D,
        pixelRatio = canvas.ownerDocument.defaultView?.devicePixelRatio || 1 } = props
      const style: CanvasOptions = { size, margin, dark, light, gradient, path2D, pixelRatio }
      const src = logo?.src
      if (resource && (resource.src !== src || resource.crossOrigin !== logo?.crossOrigin)) cancel()
      if (!logo || typeof src !== 'string') {
        if (logo !== undefined) style.logo = { ...logo, src: src as LogoPixels }
        return drawCanvas(canvas, qr, style)
      }
      if (resource?.state === 'failed') return drawCanvas(canvas, qr, style)

      // Validate visible and pending logos before treating drawing errors as recoverable.
      layout(qr, { ...style, logo }, pixelRatio, true)
      const source = { src, crossOrigin: logo.crossOrigin }
      const finish: Finish = pixels => {
        if (!pixels) {
          resource = { ...source, state: 'failed' }
          return onLogoError(logoError())
        }
        try {
          drawCanvas(canvas, qr, { ...style, logo: { ...logo, src: pixels } })
          resource = { ...source, state: 'ready', pixels }
        } catch (error) {
          resource = { ...source, state: 'failed' }
          drawCanvas(canvas, qr, style)
          onLogoError(error instanceof QRError ? error : logoError())
        }
      }
      if (resource?.state === 'ready') return finish(resource.pixels)
      // Do not excavate space for a URL that has yet to load.
      drawCanvas(canvas, qr, style)
      if (resource?.state === 'pending') resource.finish = finish
      else load(source, finish)
    } catch (error) {
      cancel()
      canvas.width = 0
      throw error
    }
  }

  return { paint, cancel }
}
