'use client'

// React 18/19. Copy examples/public/mark.svg to your app's public/ directory.
// Set the initial logo to undefined to omit it.
import React, { useId, useMemo, useState } from 'react'
import { QRCodeCanvas } from 'qrcode-universal/react'
import { encode, toPNG } from 'qrcode-universal'
import { loadLogo } from 'qrcode-universal/browser'

const gradient = { type: 'linear', startColor: '#15254b', endColor: '#572398' }

export default function Ticket() {
  const id = useId()
  const qr = useMemo(() => encode('https://example.org/', { ecl: 'H' }), [])
  const [logo, setLogo] = useState({ src: '/mark.svg', width: 3, borderRadius: 0.5 })
  const [message, setMessage] = useState('')

  async function download() {
    setMessage('')
    try {
      const image = logo && { ...logo, src: await loadLogo(logo.src) }
      const bytes = await toPNG(qr, { size: 1024, gradient, logo: image })
      const link = document.createElement('a')
      link.href = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }))
      link.download = 'ticket.png'
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 1000)
    } catch {
      setMessage('Could not export the PNG. Check the image URL and try again.')
    }
  }

  return (
    <section>
      <QRCodeCanvas value={qr} ssr="svg" idPrefix={id} label="Event registration QR code"
        gradient={gradient} logo={logo} onLogoError={() => setLogo(undefined)} />
      <button type="button" onClick={download}>Download PNG</button>
      <p role="status">{message}</p>
    </section>
  )
}
