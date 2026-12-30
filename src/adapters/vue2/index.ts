import { defineComponent, type CreateElement, type DefineComponent, type VNode } from 'vue2'
import type { SVGNode } from '../../internal/svg-tree.js'
import { canvasProps, svgProps } from '../vue-props.js'
import { createPainter } from '../paint.js'
import {
  accessibleName, canvasSize, imageKey, lazyMatrix, logoError, svgTree,
  type QRCodeSVGProps, type QRCodeCanvasProps,
} from '../shared.js'

export type { QRCodeSVGProps, QRCodeCanvasProps } from '../shared.js'

function renderNode(h: CreateElement, node: SVGNode, mounted = false, onError?: () => void): VNode {
  const image = node.tag === 'image' && onError
    ? { key: imageKey(node, mounted), on: { error: onError } } : {}
  return h(node.tag, { attrs: node.attrs, ...image },
    node.children?.map(child => renderNode(h, child, mounted, onError)))
}

const ComponentSVG = defineComponent({
  name: 'QRCodeSVG',
  props: svgProps,
  data: () => ({ failed: false, mountedURL: false }),
  mounted() {
    if (typeof this.logo?.src === 'string') this.mountedURL = true
  },
  computed: {
    matrix() { return lazyMatrix(this.$props as QRCodeSVGProps) },
  },
  watch: {
    'logo.src'() { this.failed = false },
    'logo.crossOrigin'() { this.failed = false },
  },
  render(h) {
    try {
      return renderNode(h, svgTree(this.matrix(), this.$props as QRCodeSVGProps, this.failed), this.mountedURL, () => {
        this.failed = true
        this.$emit('logo-error', logoError())
      })
    } catch (error) {
      if (!this.$el) throw error
      // Vue 2 normally retains the last successful VNode when render throws.
      // Remove the stale code and dispatch the error via Vue's error handler.
      this.$nextTick(() => { throw error })
      return h()
    }
  },
})

interface Frame {
  matrix: ReturnType<typeof lazyMatrix>
  options: QRCodeCanvasProps
}

const ComponentCanvas = defineComponent({
  name: 'QRCodeCanvas',
  props: canvasProps,
  data() {
    const painter = createPainter()
    let last: Frame | undefined
    return {
      initial: true,
      cancel: painter.cancel,
      update: (canvas: HTMLCanvasElement, frame: Frame) => {
        if (last === frame) return
        painter.paint(canvas, frame.matrix, frame.options, error => this.$emit('logo-error', error))
        last = frame
      },
    }
  },
  computed: {
    matrix() { return lazyMatrix(this) },
    frame(): Frame {
      // Read nested options during render so Vue 2 observes in-place edits.
      const { logo, gradient } = this
      const options = { ...this.$props, logo: logo && { ...logo }, gradient: gradient && { ...gradient } }
      return { options, matrix: this.matrix }
    },
  },
  methods: {
    paint() {
      const canvas = this.$refs.canvas as HTMLCanvasElement | undefined
      if (!canvas) return this.cancel()
      this.update(canvas, this.frame)
      this.initial = false
    },
  },
  mounted() { this.paint() },
  updated() { this.paint() },
  beforeDestroy() {
    this.cancel()
  },
  render(h) {
    try {
      const { options, matrix } = this.frame
      const size = canvasSize(options)
      const style = { width: size + 'px', height: size + 'px' }
      const preview = options.ssr === 'svg' && this.initial
      const canvas = h('canvas', {
        ref: 'canvas', key: 'canvas', style,
        attrs: {
          width: size, height: size, role: 'img', 'aria-label': accessibleName(options),
          hidden: preview || undefined, 'aria-hidden': preview || undefined,
        },
      })
      if (options.ssr !== 'svg') return canvas
      return h('span', { style: { ...style, display: 'inline-block' } }, [
        preview ? renderNode(h, svgTree(matrix(), options)) : null, canvas,
      ])
    } catch (error) {
      if (!this.$el) throw error
      // A failed initial paint can leave a preview. Retire it on invalid input.
      this.$nextTick(() => { throw error })
      return h()
    }
  },
})

export const QRCodeSVG = ComponentSVG as DefineComponent<typeof svgProps, {}, {}, {}, {}>
export const QRCodeCanvas = ComponentCanvas as DefineComponent<typeof canvasProps, {}, {}, {}, {}>
