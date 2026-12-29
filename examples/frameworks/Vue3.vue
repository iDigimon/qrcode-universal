<!-- Vue 3.2+. Copy examples/public/mark.svg to your app's public/ directory.
     Give each instance on the page a stable, unique id-prefix. -->
<script setup>
import { ref } from 'vue'
import { QRCodeSVG, QRCodeCanvas } from 'qrcode-universal/vue3'
import { encode, toPNG } from 'qrcode-universal'
import { loadLogo } from 'qrcode-universal/browser'

defineProps({ idPrefix: { type: String, default: 'vue3-ticket' } })
const qr = encode('https://example.org/', { ecl: 'H' })
const gradient = { type: 'linear', startColor: '#15254b', endColor: '#572398' }
const logo = ref({ src: '/mark.svg', width: 3, borderRadius: 0.5 })
const canvas = ref(false)
const message = ref('')

async function download() {
  message.value = ''
  try {
    const image = logo.value && { ...logo.value, src: await loadLogo(logo.value.src) }
    const bytes = await toPNG(qr, { size: 1024, gradient, logo: image })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }))
    link.download = 'ticket.png'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  } catch {
    message.value = 'Could not export the PNG. Check the image URL and try again.'
  }
}
</script>

<template>
  <section>
    <component :is="canvas ? QRCodeCanvas : QRCodeSVG" :value="qr" :id-prefix="idPrefix"
      :gradient="gradient" :logo="logo" label="Event registration QR code" @logo-error="logo = undefined" />
    <label><input type="checkbox" v-model="canvas"> Use Canvas</label>
    <button type="button" @click="download">Download PNG</button>
    <p role="status">{{ message }}</p>
  </section>
</template>
