import test from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { createElement } from 'react'
import { renderToString as reactSSR } from 'react-dom/server'
import { createSSRApp, h } from 'vue'
import { renderToString as vueSSR } from '@vue/server-renderer'
import Vue from 'vue2'
import { encode } from 'qrcode-universal'
import * as react from 'qrcode-universal/react'
import * as vue3 from 'qrcode-universal/vue3'

// Exercise the shipping entrypoints with the same bare 'vue' import a Vue 2
// consumer gets. The renderer must also resolve Vue 2 for its version check.
const alias = registerHooks({
  resolve: (name, context, next) => next(name === 'vue' ? 'vue2' : name, context),
})
const vue2 = await import('qrcode-universal/vue2')
const { createRenderer } = await import('vue-server-renderer')
alias.deregister()

const adapters = {
  react: (key, props) => reactSSR(createElement(react[key], props)),
  vue3: (key, props) => vueSSR(createSSRApp({ render: () => h(vue3[key], props) })),
  vue2: (key, props) => createRenderer().renderToString(
    new Vue({ render: create => create(vue2[key], { props }) })),
}

const value = 'https://example.org/private'
const qr = encode(value, { ecl: 'H' })
const gradient = { type: 'radial', startColor: '#003355', endColor: '#220033' }
const logo = { src: '/logo.png?x=1&y=2', width: 3, borderRadius: 1 }

for (const [name, render] of Object.entries(adapters)) {
  test(name + ' SSR has deterministic SVG references and keeps the payload private', async () => {
    const results = await Promise.all(['a', 'b', 'a'].map(idPrefix => render('QRCodeSVG', {
      value: qr, idPrefix, gradient, logo, label: 'Ticket <A>',
    })))
    const [a, b, again] = results
    assert.equal(a, again)
    assert.ok(!a.includes(value))
    assert.match(a, /aria-label="Ticket &lt;A&gt;"/)
    assert.match(a, /href="\/logo.png\?x=1&amp;y=2"/)
    assert.match(a, /radialGradient id="qr-61-fg"/)
    assert.match(a, /stroke="url\(#qr-61-fg\)"/)
    assert.match(a, /clip-path="url\(#qr-61-clip\)"/)
    assert.match(b, /clip-path="url\(#qr-62-clip\)"/)
    const plain = await render('QRCodeSVG', { value })
    assert.doesNotMatch(plain, /<defs|<image|private/)
    assert.match(plain, /aria-label="QR code"/)
  })

  test(name + ' Canvas SSR skips encoding unless asked for a scannable preview', async () => {
    const placeholder = await render('QRCodeCanvas', { value: '', size: 200 })
    assert.match(placeholder, /^<canvas .+width:200px/)
    assert.doesNotMatch(placeholder, /<svg|hidden/)
    const preview = await render('QRCodeCanvas', { value: qr, ssr: 'svg', idPrefix: 'a', gradient, logo })
    assert.match(preview, /<svg .*<path .*<image .*<canvas .*hidden.*aria-hidden="true"/)
    assert.ok(!preview.includes(value))
  })
}
