import test, { after } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { JSDOM } from 'jsdom'
import { encode } from 'qrcode-universal'

const { window } = new JSDOM('<main></main>', { url: 'https://example.org/' })
Object.assign(globalThis, {
  window, document: window.document, Element: window.Element, SVGElement: window.SVGElement,
  Node: window.Node, HTMLElement: window.HTMLElement, IS_REACT_ACT_ENVIRONMENT: true,
})
window.devicePixelRatio = 2
after(() => window.close())

// Both versions of Vue cache the DOM implementation when first imported.
const { createSSRApp, h, shallowRef, nextTick } = await import('vue')
const { renderToString: vueSSR } = await import('@vue/server-renderer')
const v3 = await import('qrcode-universal/vue3')
const { default: Vue } = await import('vue2')
Vue.config.productionTip = Vue.config.devtools = false
const alias = registerHooks({
  resolve: (name, context, next) => next(name === 'vue' ? 'vue2' : name, context),
})
const v2 = await import('qrcode-universal/vue2')
const { createRenderer } = await import('vue-server-renderer')
alias.deregister()
const { act, createElement, StrictMode } = await import('react')
const { renderToString: reactSSR } = await import('react-dom/server')
const { hydrateRoot } = await import('react-dom/client')
const react = await import('qrcode-universal/react')

const images = []
globalThis.Image = class {
  naturalWidth = 1
  naturalHeight = 1
  set src(url) {
    this.url = url
    images.push(this)
  }
  removeAttribute() { this.cancelled = true }
}

// Retain the same context per canvas so path reuse can be observed. Actual
// pixel output is covered separately in renderer and browser tests.
window.HTMLCanvasElement.prototype.getContext = function () {
  return this.context ??= {
    paints: 0,
    logos: 0,
    fillRect() {},
    fill(path) { this.paints++; this.path = path },
    drawImage() {},
    getImageData(x, y, w, h) { return { data: new Uint8ClampedArray(w * h * 4) } },
    putImageData() { this.logos++ },
  }
}

const clients = {
  async react(host, type, props, onLogoError) {
    const view = options => createElement(StrictMode, null,
      createElement(react[type], { ...options, onLogoError }))
    host.innerHTML = reactSSR(view(props))
    const serverNode = host.querySelector('canvas') ?? host.firstChild
    let root
    await act(() => { root = hydrateRoot(host, view(props)) })
    return {
      serverNode,
      update: options => act(() => root.render(view(options))),
      flush: fn => act(async () => { fn(); await Promise.resolve() }),
      unmount: () => act(() => root.unmount()),
    }
  },
  async vue3(host, type, props, onLogoError) {
    const options = shallowRef(props)
    const view = {
      render: () => h(v3[type], { ...options.value, onLogoError }),
      errorCaptured(error) { onLogoError(error); return false },
    }
    host.innerHTML = await vueSSR(createSSRApp(view))
    const serverNode = host.querySelector('canvas') ?? host.firstChild
    const app = createSSRApp(view)
    app.mount(host)
    await nextTick()
    return {
      serverNode,
      update: next => { options.value = next; return nextTick() },
      flush: async fn => { fn(); await Promise.resolve(); await nextTick() },
      unmount: () => app.unmount(),
    }
  },
  async vue2(host, type, props, onLogoError) {
    const make = () => new Vue({
      data: () => ({ options: props }),
      errorCaptured(error) { onLogoError(error); return false },
      render(create) {
        return create(v2[type], { props: this.options, on: { 'logo-error': onLogoError } })
      },
    })
    host.innerHTML = await createRenderer().renderToString(make())
    const serverNode = host.querySelector('canvas') ?? host.firstChild
    const vm = make().$mount(host.firstChild, true)
    await Vue.nextTick()
    return {
      serverNode,
      update: next => { vm.options = next; return Vue.nextTick() },
      flush: fn => { fn(); return Vue.nextTick() },
      unmount: () => vm.$destroy(),
    }
  },
}

const value = 'https://example.org/reg'
const logo = { src: '/brand.png', width: 3, borderRadius: 1 }
const gradient = { type: 'linear', startColor: '#220000', endColor: '#001155' }

for (const [name, mount] of Object.entries(clients)) {
  async function hydrate(t, type, props) {
    const host = document.querySelector('main')
    const warnings = []
    const errors = []
    t.mock.method(console, 'warn', (...args) => warnings.push(args[0]))
    t.mock.method(console, 'error', (...args) => warnings.push(args[0]))
    const client = await mount(host, type, props, error => errors.push(error.code))
    assert.deepEqual(warnings, [], 'No hydration warnings expected')
    assert.equal(client.serverNode, host.querySelector(type === 'QRCodeSVG' ? 'svg' : 'canvas'))
    return { host, errors, warnings, ...client }
  }

  test(name + ' hydrates SVG, recovers from a broken image and updates content', async t => {
    const props = { value, ecl: 'H', idPrefix: 'foo', logo, gradient }
    const { host, errors, warnings, update, flush, unmount } = await hydrate(t, 'QRCodeSVG', props)
    const path = () => host.querySelector('path').getAttribute('d')
    const before = path()
    assert.equal(host.querySelector('image').namespaceURI, 'http://www.w3.org/2000/svg')
    await flush(() => host.querySelector('image').dispatchEvent(new window.Event('error')))
    assert.deepEqual(errors, ['LOGO_LOAD_FAILED'])
    assert.equal(host.querySelectorAll('image, clipPath').length, 0)
    assert.equal(host.querySelectorAll('rect').length, 1)
    assert.equal(path(), before)
    await update({ ...props, logo: { ...logo, src: '/next.png' } })
    assert.equal(host.querySelector('image').getAttribute('href'), '/next.png')
    await update({ value: encode('next'), dark: '#113355' })
    assert.notEqual(path(), before)
    assert.equal(host.querySelector('path').getAttribute('stroke'), '#113355')
    assert.deepEqual(warnings, [])
    await unmount()
  })

  for (const ssr of ['placeholder', 'svg']) {
    test(name + ' hydrates ' + ssr + ', reuses the path and redraws on changes', async t => {
      const paths = []
      const path2D = () => {
        const path = { rect() {} }
        paths.push(path)
        return path
      }
      const props = { value, ssr, size: 200, path2D }
      const { host, serverNode: canvas, warnings, update, unmount } = await hydrate(t, 'QRCodeCanvas', props)
      assert.equal(canvas.hidden, false)
      assert.equal(host.querySelector('svg'), null)
      assert.equal(canvas.width, 400)
      assert.equal(paths.length, 1)
      await update({ ...props, dark: '#112233' })
      assert.equal(canvas.context.fillStyle, '#112233')
      assert.equal(paths.length, 1)
      await update({ ...props, value: new Uint8Array([1, 2, 3]), size: 210, pixelRatio: 1 })
      assert.equal(canvas.width, 210)
      assert.equal(paths.length, 2)
      assert.deepEqual(warnings, [])
      await unmount()
    })
  }

  for (const type of ['QRCodeSVG', 'QRCodeCanvas']) {
    test(name + ' ' + type + ' removes invalid content and can recover', async t => {
      const { host, errors, update, unmount } = await hydrate(t, type, { value })
      const bad = { value: encode('matrix'), ecl: 'H' }
      if (name === 'react') {
        await assert.rejects(async () => { await update(bad) }, { code: 'INVALID_OPTION' })
      } else {
        await update(bad)
        await Promise.resolve()
        assert.deepEqual(errors, ['INVALID_OPTION'])
      }
      assert.equal(host.querySelector('svg'), null)
      assert.ok(!host.querySelector('canvas')?.width)
      await update({ value: encode('recovered') })
      assert.ok(host.querySelector('svg path') || host.querySelector('canvas')?.width)
      await unmount()
    })
  }

  test(name + ' cancels superseded and unmounted logo requests and draws only successful images', async t => {
    const props = { value, logo, ecl: 'H', path2D: () => ({ rect() {} }) }
    const { errors, serverNode: canvas, update, unmount, flush } = await hydrate(t, 'QRCodeCanvas', props)
    const ctx = canvas.context
    const stale = images.at(-1)
    const late = stale.onload
    assert.ok(ctx.paints > 0)
    assert.equal(ctx.logos, 0)
    await update({ ...props, logo: { ...logo, src: '/fallback.png' } })
    assert.equal(stale.cancelled, true)
    await flush(late)
    assert.equal(ctx.logos, 0)
    await flush(images.at(-1).onerror)
    assert.deepEqual(errors, ['LOGO_LOAD_FAILED'])
    assert.equal(ctx.logos, 0)
    await update(props)
    await flush(images.at(-1).onload)
    assert.equal(ctx.logos, 1)
    await update({ ...props, logo: { src: '/pending.png' } })
    const pending = images.at(-1)
    await unmount()
    assert.equal(pending.cancelled, true)
    assert.deepEqual(errors, ['LOGO_LOAD_FAILED'])
  })
}
