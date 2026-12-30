import {
  computed, defineComponent, h, onBeforeUnmount, onMounted, ref, watch, watchEffect,
  type ComponentOptionsMixin, type DefineComponent, type Ref, type VNode,
} from 'vue'
import type { QRError } from '../../types.js'
import type { SVGNode } from '../../internal/svg-tree.js'
import { canvasProps, svgProps } from '../vue-props.js'
import { createPainter } from '../paint.js'
import { accessibleName, canvasSize, imageKey, lazyMatrix, logoError, svgTree } from '../shared.js'

export type { QRCodeSVGProps, QRCodeCanvasProps } from '../shared.js'

interface ImageBinding {
  ref: Ref<SVGImageElement | undefined>
  onError(event: Event): void
}

function renderNode(node: SVGNode, mounted = false, image?: ImageBinding): VNode {
  const attrs = node.tag === 'image'
    ? { ...node.attrs, key: imageKey(node, mounted), ...image }
    : node.attrs
  return h(node.tag, attrs, node.children?.map(child => renderNode(child, mounted, image)))
}

const ComponentSVG = defineComponent({
  name: 'QRCodeSVG',
  props: svgProps,
  emits: ['logo-error'],
  setup(props, { emit }) {
    const matrix = computed(() => lazyMatrix(props))
    const mounted = ref(false)
    onMounted(() => {
      if (typeof props.logo?.src === 'string') mounted.value = true
    })
    const failed = ref(false)
    watch([() => props.logo?.src, () => props.logo?.crossOrigin], () => { failed.value = false })
    const current = ref<SVGImageElement>()
    const image: ImageBinding = {
      ref: current,
      onError(event) {
        // A detached host can still own the active image. Ignore only stale events.
        if (failed.value || event.currentTarget !== current.value) return
        failed.value = true
        emit('logo-error', logoError())
      },
    }
    return () => renderNode(svgTree(matrix.value(), props, failed.value), mounted.value, image)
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

    onBeforeUnmount(painter.cancel)
    watchEffect(() => {
      if (!surface.value) return painter.cancel()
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

// Vue accepts both spellings of the listener. Its JSX type only capitalizes
// the first character of an event name, so declare the camel-case alias too.
type LogoEvents = Record<'logo-error' | 'logoError', (error: QRError) => void>
type Component<Props> = DefineComponent<Props, {}, {}, {}, {}, ComponentOptionsMixin, ComponentOptionsMixin, LogoEvents>
export const QRCodeSVG = ComponentSVG as Component<typeof svgProps>
export const QRCodeCanvas = ComponentCanvas as Component<typeof canvasProps>
