import Vue from 'vue'
import * as ui from 'qrcode-universal/vue2'
import { codes, initial } from './fixture.mjs'

Vue.config.productionTip = Vue.config.devtools = false

export function view() {
  return new Vue({
    data: () => ({ value: initial }),
    render(h) {
      return h('section', codes(this.value, (type, props) => h(ui[type], { props })))
    },
  })
}

export function mount(host) {
  const vm = view().$mount(host.firstElementChild, true)
  return next => { vm.value = next }
}
