import {
  computed, defineComponent, h, ref, watch, watchEffect,
  type DefineComponent, type VNode,
} from 'vue'
import type { SVGNode } from '../../internal/svg-tree.js'
import { canvasProps, svgProps } from '../vue-props.js'
import { createPainter } from '../paint.js'
import { accessibleName, canvasSize, lazyMatrix, logoError, svgTree } from '../shared.js'

export type { QRCodeSVGProps, QRCodeCanvasProps } from '../shared.js'

function renderNode(node: SVGNode, onError?: () => void): VNode {
  const attrs = node.tag === 'image'
    ? { ...node.attrs, key: node.attrs.href, onError }
    : node.attrs
  return h(node.tag, attrs, node.children?.map(child => renderNode(child, onError)))
}

const ComponentSVG = defineComponent({
  name: 'QRCodeSVG',
  props: svgProps,
  emits: ['logo-error'],
  setup(props, { emit }) {
    const matrix = computed(() => lazyMatrix(props)())
    const failed = ref(false)
    watch([() => props.logo?.src, () => props.logo?.crossOrigin], () => { failed.value = false })
    return () => renderNode(svgTree(matrix.value, props, failed.value), () => {
      failed.value = true
      emit('logo-error', logoError())
    })
  },
})

const ComponentCanvas = defineComponent({
  name: 'QRCodeCanvas',
  props: canvasProps,
  emits: ['logo-error'],
  setup(props, { emit }) {
    const matrix = computed(() => lazyMatrix(props))
    const ready = ref(false)
    const surface = ref<HTMLCanvasElement>()
    const painter = createPainter()

    watchEffect(cleanup => {
      if (!surface.value) return
      cleanup(painter.cancel)
      painter.paint(surface.value, matrix.value, props, error => emit('logo-error', error))
      ready.value = true
    }, { flush: 'post' })

    return () => {
      const size = canvasSize(props)
      const style = { width: size + 'px', height: size + 'px' }
      const preview = props.ssr === 'svg' && !ready.value
      const canvas = h('canvas', {
        ref: surface, key: 'canvas', style, width: size, height: size,
        role: 'img', 'aria-label': accessibleName(props),
        hidden: preview || undefined, 'aria-hidden': preview || undefined,
      })
      if (props.ssr !== 'svg') return canvas
      return h('span', { style: { ...style, display: 'inline-block' } }, [
        preview ? renderNode(svgTree(matrix.value(), props)) : null, canvas,
      ])
    }
  },
})

export const QRCodeSVG = ComponentSVG as DefineComponent<typeof svgProps, {}, {}, {}, {}>
export const QRCodeCanvas = ComponentCanvas as DefineComponent<typeof canvasProps, {}, {}, {}, {}>
