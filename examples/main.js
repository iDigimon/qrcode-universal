import { encode, checkLogoPlacement, toSVG, toPNG, drawCanvas } from 'qrcode-universal'
import { loadLogo } from 'qrcode-universal/browser'

const byId = id => document.getElementById(id)
const canvas = byId('canvas'), picture = byId('picture')
const warning = byId('warning'), info = byId('info')
const savePNG = byId('savePNG'), saveSVG = byId('saveSVG')
const language = document.querySelector('qr-language')
const logoSettings = byId('logoSettings'), logoSource = byId('logoSource')
const logoWidth = byId('logoWidth'), logoHeight = byId('logoHeight')
const logoRadius = byId('logoRadius'), logoPadding = byId('logoPadding')
const loading = byId('loading')
let logoRequest, sourceTimer, revision = 0, url
let preview, errorCode, cached

// Keep only the current payload. Style and format changes reuse its selected mask.
function currentMatrix() {
  const value = byId('content').value
  const ecl = byId('ecl').value
  if (cached && cached.value === value && cached.qr.ecl === ecl) return cached.qr
  cached = undefined
  const qr = encode(value, { ecl })
  cached = { value, qr }
  return qr
}

function showStatus() {
  const text = language.messages
  warning.textContent = errorCode ? text[errorCode] || text.error : ''
  info.value = preview
    ? `V${preview.version}-${preview.ecl} · ${preview.size} × ${preview.size} · ${text.mask} ${preview.mask}`
    : ''
}

function showError(code) {
  loading.hidden = true
  errorCode = code
  showStatus()
}

async function readLogo(qr, src, crossOrigin, excavate) {
  // Changing the default preserves dimensions the user has already edited.
  logoWidth.defaultValue = logoHeight.defaultValue = qr.version === 1 ? '1' : '3'
  const width = logoWidth.valueAsNumber, height = logoHeight.valueAsNumber
  if (!logoWidth.validity.valid || !logoHeight.validity.valid ||
      !Number.isSafeInteger(width) || !Number.isSafeInteger(height) ||
      (excavate && !logoPadding.validity.valid)) return { error: 'logoSizeError' }
  logoRadius.max = String(Math.min(width, height) / 2)
  if (!logoRadius.validity.valid) return { error: 'logoRadiusError' }
  const borderRadius = logoRadius.valueAsNumber
  const padding = excavate ? logoPadding.valueAsNumber : 0

  const placement = { width, height, borderRadius, excavate, padding }
  try {
    checkLogoPlacement(qr, placement)
  } catch (error) {
    if (error.code !== 'LOGO_OVERLAP') throw error
    // A central alignment pattern blocks even the smallest possible logo.
    try { checkLogoPlacement(qr, { width: 1, excavate: false }) }
    catch { return { error: 'centerReserved' } }
    return { error: 'LOGO_OVERLAP' }
  }
  if (!logoRequest) {
    const controller = new AbortController()
    const pixels = loadLogo(src, { crossOrigin, signal: controller.signal })
    logoRequest = { src, crossOrigin, controller, pixels }
  }
  const request = logoRequest
  try {
    return { src: await request.pixels, ...placement }
  } catch (error) {
    if (request === logoRequest) logoRequest = undefined
    return { error: error.code === 'INVALID_OPTION' ? 'logoSourceError' : 'LOGO_LOAD_FAILED' }
  }
}

function download(blob, name) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

async function update(event) {
  const current = ++revision
  const mode = document.querySelector('[name=paint]:checked').value
  const view = document.querySelector('[name=view]:checked').value
  const start = byId('start'), end = byId('end')
  const enabled = byId('logo').checked
  const src = logoSource.value.trim()
  const crossOrigin = byId('logoCrossOrigin').value || undefined
  const excavate = byId('logoExcavate').checked
  logoSettings.hidden = logoSettings.disabled = !enabled
  logoPadding.disabled = !excavate
  clearTimeout(sourceTimer)
  if (logoRequest && (!enabled || src !== logoRequest.src || crossOrigin !== logoRequest.crossOrigin)) {
    logoRequest.controller.abort()
    logoRequest = undefined
  }
  end.disabled = mode === 'solid'
  for (const input of [start, end]) input.nextElementSibling.value = input.value.toUpperCase()
  preview = errorCode = undefined
  showStatus()
  loading.hidden = canvas.hidden = picture.hidden = true
  savePNG.disabled = saveSVG.disabled = true
  savePNG.onclick = saveSVG.onclick = null
  if (url) URL.revokeObjectURL(url)
  // Avoid requesting a new image on every keystroke.
  if (event?.target === logoSource) {
    loading.hidden = false
    sourceTimer = setTimeout(update, 350)
    return
  }
  try {
    const qr = currentMatrix()
    const options = {
      size: Number(byId('size').value),
      dark: start.value,
      gradient: mode === 'solid' ? undefined : { type:mode, startColor:start.value, endColor:end.value },
    }
    if (enabled) {
      loading.hidden = false
      const logo = await readLogo(qr, src, crossOrigin, excavate)
      if (current !== revision) return
      if (logo.error) return showError(logo.error)
      loading.hidden = true
      options.logo = logo
    }
    const svg = () => new Blob([toSVG(qr, { ...options, idPrefix:'preview' })], { type:'image/svg+xml' })
    const png = async () => new Blob([await toPNG(qr, options)], { type:'image/png' })
    if (view === 'canvas') {
      drawCanvas(canvas, qr, options)
      canvas.hidden = false
    } else {
      const blob = view === 'png' ? await png() : svg()
      if (current !== revision) return
      picture.src = url = URL.createObjectURL(blob)
      picture.hidden = false
    }
    preview = qr
    showStatus()
    saveSVG.onclick = () => download(svg(), 'qrcode.svg')
    savePNG.onclick = async () => {
      try { download(await png(), 'qrcode.png') }
      catch {
        if (current === revision) showError('exportError')
      }
    }
    savePNG.disabled = saveSVG.disabled = false
  } catch (error) {
    if (current === revision) showError(error.code || 'error')
  }
}

language.addEventListener('localechange', showStatus)
document.querySelector('main').addEventListener('input', update)
update()
