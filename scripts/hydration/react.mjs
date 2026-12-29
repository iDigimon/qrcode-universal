import { createElement as h } from 'react'
import { hydrateRoot } from 'react-dom/client'
import * as ui from 'qrcode-universal/react'
import { codes, initial } from './fixture.mjs'

export function view(value = initial) {
  return h('section', null, ...codes(value, (type, props) => h(ui[type], props)))
}

export function mount(host) {
  const root = hydrateRoot(host, view())
  return value => root.render(view(value))
}
