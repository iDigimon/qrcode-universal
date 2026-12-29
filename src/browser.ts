import { QRError, type LogoPixels, type LogoOptions } from './types.js'
import { checkCrossOrigin, checkDimensions, checkImageURL } from './internal/logo.js'

export type { LogoPixels } from './types.js'

export interface LoadLogoOptions {
  crossOrigin?: LogoOptions['crossOrigin']
  signal?: AbortSignal
}

/** Decode off the destination canvas so a failed CORS check cannot taint a QR. */
export async function loadLogo(src: string, options: LoadLogoOptions = {}): Promise<LogoPixels> {
  checkImageURL(src)
  const { crossOrigin = 'anonymous', signal } = options
  checkCrossOrigin(crossOrigin)
  const failure = () => new QRError('LOGO_LOAD_FAILED', 'Could not load or read logo pixels.')
  if (signal?.aborted || typeof document === 'undefined' || typeof Image === 'undefined') throw failure()
  const image = new Image()
  image.crossOrigin = crossOrigin
  await new Promise<void>((resolve, reject) => {
    const clear = () => {
      image.onload = image.onerror = null
      signal?.removeEventListener('abort', abort)
    }
    const abort = () => {
      clear()
      image.removeAttribute('src')
      reject(failure())
    }
    image.onload = () => { clear(); resolve() }
    image.onerror = () => { clear(); reject(failure()) }
    signal?.addEventListener('abort', abort, { once: true })
    try { image.src = src } catch { clear(); reject(failure()) }
  })
  if (signal?.aborted) throw failure()
  const { naturalWidth: width, naturalHeight: height } = image
  checkDimensions(width, height)
  try {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw failure()
    ctx.drawImage(image, 0, 0)
    return { width, height, data: ctx.getImageData(0, 0, width, height).data }
  } catch { throw failure() }
}
