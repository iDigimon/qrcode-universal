<!-- Vue 2.7.16. Copy examples/public/mark.svg to your app's public/ directory.
     Give each instance on the page a stable, unique id-prefix. -->
<template>
  <section>
    <QRCodeCanvas :value="qr" ssr="svg" :id-prefix="idPrefix" label="Event registration QR code"
      :gradient="gradient" :logo="logo" @logo-error="logo = undefined" />
    <button type="button" @click="download">Download PNG</button>
    <p role="status">{{ message }}</p>
  </section>
</template>

<script>
import { QRCodeCanvas } from 'qrcode-universal/vue2'
import { encode, toPNG } from 'qrcode-universal'
import { loadLogo } from 'qrcode-universal/browser'

export default {
  components: { QRCodeCanvas },
  props: { idPrefix: { type: String, default: 'vue2-ticket' } },
  data() {
    return {
      qr: encode('https://example.org/', { ecl: 'H' }),
      gradient: { type: 'radial', startColor: '#005948', endColor: '#0c2456' },
      logo: { src: '/mark.svg', width: 3, borderRadius: 0.5 },
      message: '',
    }
  },
  methods: {
    async download() {
      this.message = ''
      try {
        const logo = this.logo && { ...this.logo, src: await loadLogo(this.logo.src) }
        const bytes = await toPNG(this.qr, { size: 1024, gradient: this.gradient, logo })
        const link = document.createElement('a')
        link.href = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }))
        link.download = 'ticket.png'
        link.click()
        setTimeout(() => URL.revokeObjectURL(link.href), 1000)
      } catch {
        this.message = 'Could not export the PNG. Check the image URL and try again.'
      }
    },
  },
}
</script>
