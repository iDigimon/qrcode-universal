import { createElement as h } from 'react'
import { hydrateRoot } from 'react-dom/client'
import * as ui from 'qrcode-universal/react'
import { codes, initial } from './fixture.mjs'

export function view(value = initial) {
  return h('section', null, ...codes(value, (type, props, onLogoError) => h(ui[type], { ...props, onLogoError })))
}

export function mount(host, start = initial) {
  const root = hydrateRoot(host, view(start))
  return value => root.render(view(value))
}
