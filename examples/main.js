import { encode, toSVG, toPNG, drawCanvas } from 'qrcode-universal'
import { loadLogo } from 'qrcode-universal/browser'

const byId = id => document.getElementById(id)
const canvas = byId('canvas'), picture = byId('picture')
const warning = byId('warning'), info = byId('info')
const savePNG = byId('savePNG'), saveSVG = byId('saveSVG')
const language = document.querySelector('qr-language')
let logo, revision = 0, url
let preview, errorCode

function showStatus() {
  const text = language.messages
  warning.textContent = errorCode ? text[errorCode] || text.error : ''
  info.value = preview
    ? `V${preview.version}-${preview.ecl} · ${preview.size} × ${preview.size} · ${text.mask} ${preview.mask}`
    : ''
}

function download(blob, name) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

async function update() {
  const current = ++revision
  const mode = document.querySelector('[name=paint]:checked').value
  const view = document.querySelector('[name=view]:checked').value
  const start = byId('start'), end = byId('end')
  end.disabled = mode === 'solid'
  for (const input of [start, end]) input.nextElementSibling.value = input.value.toUpperCase()
  preview = errorCode = undefined
  showStatus()
  canvas.hidden = picture.hidden = true
  savePNG.disabled = saveSVG.disabled = true
  if (url) URL.revokeObjectURL(url)
  try {
    const qr = encode(byId('content').value, { ecl: byId('ecl').value })
    const options = {
      size: Number(byId('size').value),
      dark: start.value,
      gradient: mode === 'solid' ? undefined : { type:mode, startColor:start.value, endColor:end.value },
    }
    if (byId('logo').checked) {
      logo ??= await loadLogo('./mark.svg')
      options.logo = { src: logo, width: qr.version === 1 ? 1 : 3, borderRadius: 0.4 }
    }
    if (current !== revision) return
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
        if (current === revision) {
          errorCode = 'exportError'
          showStatus()
        }
      }
    }
    savePNG.disabled = saveSVG.disabled = false
  } catch (error) {
    if (current === revision) {
      errorCode = error.code || 'error'
      showStatus()
    }
  }
}

language.addEventListener('localechange', showStatus)
document.querySelector('main').addEventListener('input', update)
update()
