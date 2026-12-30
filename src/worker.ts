import { encode } from './core/index.js'
import { byteViewKind, byteViewLength } from './internal/bytes.js'
import { toPNG } from './render/png.js'
import { toSVG } from './render/svg.js'
import {
  QRError, type EncodeOptions, type Input, type PNGBytes, type PNGOptions, type SVGOptions,
} from './types.js'

export type QRRequest = { value: Input; encode?: EncodeOptions } & (
  | { format: 'png'; render?: PNGOptions }
  | { format: 'svg'; render?: SVGOptions }
)
type Request = QRRequest & { id: number }
type Response = { id: number } & (
  | { data: PNGBytes | string }
  | { error: Pick<QRError, 'code' | 'message'> }
)

export interface QRWorkerScope {
  addEventListener(type: 'message', listener: (event: MessageEvent<Request>) => void): void
  removeEventListener(type: 'message', listener: (event: MessageEvent<Request>) => void): void
  postMessage(response: Response, transfer: ArrayBuffer[]): void
}

/** Install in a dedicated module worker. Returns a function to remove the listener. */
export function installQRWorker(scope: QRWorkerScope): () => void {
  const handle = async ({ data: request }: MessageEvent<Request>) => {
    const { id, value, format } = request
    try {
      const qr = encode(value, request.encode)
      if (format === 'svg') {
        scope.postMessage({ id, data: toSVG(qr, request.render) }, [])
      } else if (format === 'png') {
        const data = await toPNG(qr, request.render)
        // toPNG allocates its own exact-length buffer, never a source or shared view.
        scope.postMessage({ id, data }, [data.buffer])
      } else {
        throw new QRError('INVALID_OPTION', 'Expected a PNG or SVG request.')
      }
    } catch (cause) {
      const error = cause instanceof QRError ? cause : new QRError('INVALID_INPUT', 'Worker request failed.')
      scope.postMessage({ id, error: { code: error.code, message: error.message } }, [])
    }
  }
  scope.addEventListener('message', handle)
  return () => scope.removeEventListener('message', handle)
}

// Read the real storage even if a typed array shadows buffer or byteLength.
const getBuffer = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(Uint8Array.prototype), 'buffer')!.get!
const getBufferLength = Object.getOwnPropertyDescriptor(ArrayBuffer.prototype, 'byteLength')!.get!

function needsCopy(view: Uint8Array | Uint8ClampedArray): boolean {
  const buffer = getBuffer.call(view)
  return !(buffer instanceof ArrayBuffer) || byteViewLength(view) !== getBufferLength.call(buffer)
}

// Capture nested getters once. Preserve malformed options for renderer validation
// instead of turning arrays into valid option objects with a spread.
function snapshotRender(render: QRRequest['render']) {
  if (!render || typeof render !== 'object' || Array.isArray(render) || !('logo' in render)) return render
  const options = { ...render }
  const { logo } = options
  if (!logo || typeof logo !== 'object' || Array.isArray(logo)) return options
  options.logo = { ...logo }
  const { src } = options.logo
  if (src && typeof src === 'object') {
    const { width, height, data } = src
    const kind = byteViewKind(data)
    const pixels = !kind || !needsCopy(data) ? data
      : kind === 'Uint8Array' ? new Uint8Array(data) : new Uint8ClampedArray(data)
    options.logo.src = { width, height, data: pixels }
  }
  return options
}

// Structured cloning shares SharedArrayBuffer storage and copies the entire
// backing store of subviews. Give both cases an ordinary exact-sized buffer.
function snapshot(request: QRRequest, id: number, queued: boolean): Request {
  const copy = { ...request, id }
  const { value, render } = copy
  if (typeof value !== 'string' && byteViewKind(value) === 'Uint8Array' && needsCopy(value)) {
    copy.value = new Uint8Array(value)
  }
  if (render) copy.render = snapshotRender(render)
  // A free slot calls postMessage synchronously. Only waiting jobs need to
  // snapshot the other options and ordinary full-length views here.
  return queued ? structuredClone(copy) : copy
}

interface Job {
  request: Request
  resolve: (data: string | PNGBytes) => void
  reject: (reason: unknown) => void
  cleanup: () => void
}

export interface QRWorkerClient {
  generate(request: QRRequest & { format: 'png' }, signal?: AbortSignal): Promise<PNGBytes>
  generate(request: QRRequest & { format: 'svg' }, signal?: AbortSignal): Promise<string>
  generate(request: QRRequest, signal?: AbortSignal): Promise<string | PNGBytes>
  close(): void
}

/** Owns and terminates the supplied worker(s). One in-flight operation per worker. */
export function createQRWorker(
  source: Worker | (() => Worker),
  { concurrency = 1, maxQueue = 32 }: { concurrency?: number; maxQueue?: number } = {},
): QRWorkerClient {
  if (!Number.isSafeInteger(concurrency) || concurrency < 1 || concurrency > 32 ||
      (concurrency > 1 && typeof source !== 'function') ||
      !Number.isSafeInteger(maxQueue) || maxQueue < 0) {
    throw new QRError('INVALID_OPTION', 'Invalid worker count or queue size.')
  }
  const pending: Job[] = []
  const busy = new Map<Worker, Job>()
  const workers = new Set<Worker>()
  let nextId = 0
  let closed = false

  function close(error = new Error('QR worker closed')) {
    if (closed) return
    closed = true
    for (const job of [...pending, ...busy.values()]) {
      job.cleanup()
      job.reject(error)
    }
    pending.length = 0
    busy.clear()
    for (const worker of workers) {
      worker.removeEventListener('message', receive)
      worker.removeEventListener('error', fail)
      worker.removeEventListener('messageerror', fail)
      worker.terminate()
    }
    workers.clear()
  }
  function fail() { close(new Error('QR worker failed')) }
  function receive(this: Worker, { data }: MessageEvent<Response>) {
    const job = busy.get(this)
    if (!job || job.request.id !== data?.id) return
    busy.delete(this)
    job.cleanup()
    if ('error' in data) job.reject(new QRError(data.error.code, data.error.message))
    else job.resolve(data.data)
    dispatch()
  }
  function dispatch() {
    for (const worker of workers) {
      while (!busy.has(worker) && pending.length) {
        const job = pending.shift()!
        busy.set(worker, job)
        try {
          // Never detach caller-owned input or logo bytes.
          worker.postMessage(job.request)
        } catch (error) {
          busy.delete(worker)
          job.cleanup()
          job.reject(error)
        }
      }
    }
  }

  try {
    for (let i = 0; i < concurrency; i++) {
      const worker = typeof source === 'function' ? source() : source
      if (!worker || typeof worker.postMessage !== 'function' || typeof worker.terminate !== 'function' ||
          typeof worker.addEventListener !== 'function' || typeof worker.removeEventListener !== 'function') {
        throw new QRError('INVALID_OPTION', 'Expected a dedicated Worker instance.')
      }
      if (workers.has(worker)) throw new QRError('INVALID_OPTION', 'Expected a new worker per slot.')
      workers.add(worker)
      worker.addEventListener('message', receive)
      worker.addEventListener('error', fail)
      worker.addEventListener('messageerror', fail)
    }
  } catch (error) {
    close()
    throw error
  }
  function generate(request: QRRequest, signal?: AbortSignal): Promise<string | PNGBytes> {
    return new Promise((resolve, reject) => {
      if (closed) return reject(new Error('QR worker closed'))
      if (signal?.aborted) return reject(signal.reason)
      if (busy.size === concurrency && pending.length >= maxQueue) {
        return reject(new RangeError('QR worker queue full'))
      }
      const abort = () => {
        const index = pending.indexOf(job)
        if (index >= 0) pending.splice(index, 1)
        // Keep the slot occupied until a running synchronous encode replies.
        reject(signal!.reason)
      }
      const job: Job = { request: snapshot(request, nextId++, busy.size === concurrency), resolve, reject,
        cleanup: () => signal?.removeEventListener('abort', abort) }
      signal?.addEventListener('abort', abort, { once: true })
      pending.push(job)
      dispatch()
    })
  }
  return { generate: generate as QRWorkerClient['generate'], close: () => close() }
}
