import { createSSRApp, h, shallowRef } from 'vue'
import * as ui from 'qrcode-universal/vue3'
import { codes, initial } from './fixture.mjs'

export function view(value = shallowRef(initial)) {
  return createSSRApp({
    render: () => h('section', codes(value.value, (type, props, onLogoError) => h(ui[type], { ...props, onLogoError }))),
  })
}

export function mount(host, start = initial) {
  const value = shallowRef(start)
  view(value).mount(host)
  return next => { value.value = next }
}
