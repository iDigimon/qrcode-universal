import Vue from 'vue'
import * as ui from 'qrcode-universal/vue2'
import { codes, initial } from './fixture.mjs'

Vue.config.productionTip = Vue.config.devtools = false

export function view(start = initial) {
  return new Vue({
    data: () => ({ value: start }),
    render(h) {
      return h('section', codes(this.value, (type, props, onError) => h(ui[type], {
        props, on: onError ? { 'logo-error': onError } : {},
      })))
    },
  })
}

export function mount(host, start = initial) {
  const vm = view(start).$mount(host.firstElementChild, true)
  return next => { vm.value = next }
}
