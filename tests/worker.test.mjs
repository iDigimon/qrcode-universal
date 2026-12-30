import test from 'node:test'
import assert from 'node:assert/strict'
import { createQRWorker, installQRWorker } from 'qrcode-universal/worker'
import { encode, toPNG, toSVG, QRError } from 'qrcode-universal'

class LocalWorker extends EventTarget {
  sent = []
  replies = []
  stopped = false
  scope = Object.assign(new EventTarget(), {
    postMessage: (data, transfer) => {
      const copy = structuredClone(data, { transfer })
      this.replies.push({copy, transfer})
      this.dispatchEvent(new MessageEvent('message', {data:copy}))
    },
  })
  uninstall = installQRWorker(this.scope)
  postMessage(message) {
    this.sent.push(structuredClone(message))
  }
  release() {
    this.scope.dispatchEvent(new MessageEvent('message', { data: this.sent.shift() }))
  }
  terminate() {
    this.stopped = true
    this.uninstall()
  }
}
const data = new Uint8Array([64, 0, 250, 127])
const png = { value: data, encode: {ecl:'Q'}, format:'png', render:{size:270} }
const svg = { value:'A', format:'svg' }

test('worker protocol only transfers the output PNG backing buffer', async () => {
  const worker = new LocalWorker()
  const client = createQRWorker(worker)
  const bytes = client.generate(png)
  const markup = client.generate(svg)
  assert.equal(worker.sent.length, 1)
  worker.release()
  assert.deepEqual(await bytes, await toPNG(encode(data, png.encode), png.render))
  assert.equal(worker.replies[0].transfer[0].byteLength, 0)
  assert.equal(data.length, 4)
  worker.release()
  assert.equal(await markup, toSVG(encode('A')))
  assert.deepEqual(worker.replies[1].transfer, [])
  const failed = client.generate({...svg,value:''})
  worker.release()
  await assert.rejects(failed,e => e instanceof QRError && e.code==='INVALID_INPUT')
  client.close()
  assert(worker.stopped)
})

test('bounded worker pool, abort waiting or active jobs, ignore stale replies and close', async () => {
  const workers = []
  const client = createQRWorker(() => {
    const worker = new LocalWorker()
    workers.push(worker)
    return worker
  }, {concurrency:2,maxQueue:1})
  const a = new AbortController(), b = new AbortController()
  const first = client.generate(svg, a.signal), second = client.generate(svg)
  const waiting = client.generate(svg, b.signal)
  await assert.rejects(client.generate(svg), RangeError)
  b.abort()
  await assert.rejects(waiting, {name:'AbortError'})
  a.abort()
  await assert.rejects(first,{name:'AbortError'})
  const next = client.generate({...svg,value:'B'})
  workers[0].release()
  assert.equal(workers[0].sent[0].value, 'B')
  workers[0].release()
  assert.equal(await next, toSVG(encode('B')))
  client.close()
  await assert.rejects(second,/closed/)
  await assert.rejects(client.generate(svg),/closed/)
  assert(workers.every(worker => worker.stopped))
})

test('misconfiguration and worker errors do not leave a pending request', async () => {
  assert.throws(() => createQRWorker(null), {code:'INVALID_OPTION'})
  const started = new LocalWorker()
  const slots = [started, {}]
  assert.throws(() => createQRWorker(() => slots.shift(), { concurrency: 2 }), {code:'INVALID_OPTION'})
  assert(started.stopped)
  assert.throws(() => createQRWorker(new LocalWorker(),{concurrency:2}), {code:'INVALID_OPTION'})
  const worker = new LocalWorker()
  const pool = createQRWorker(worker)
  const result = pool.generate(svg)
  worker.dispatchEvent(new Event('error'))
  await assert.rejects(result,/failed/)
  assert(worker.stopped)
})

test('queue takes ownership of a snapshot, not the caller’s mutable view', async () => {
  const worker = new LocalWorker()
  const client = createQRWorker(worker)
  const first = client.generate(svg)
  const request = { value:new Uint8Array([0,1,2]), format:'svg', encode:{version:1} }
  const second = client.generate(request)
  request.value.fill(42)
  request.encode.version = 2
  worker.release()
  await first
  worker.release()
  assert.equal(await second, toSVG(encode(new Uint8Array([0,1,2]), {version:1})))
  client.close()
})

test('active and queued requests snapshot only the visible input and logo bytes', async () => {
  const worker = new LocalWorker()
  const client = createQRWorker(worker)
  const options = { version: 3, ecl: 'H', mask: 0 }
  for (const [value, data, format] of [
    [new Uint8Array(new SharedArrayBuffer(3)), new Uint8ClampedArray(new SharedArrayBuffer(4)), 'svg'],
    [new Uint8Array(new SharedArrayBuffer(20), 2, 3), new Uint8Array(new SharedArrayBuffer(32), 5, 4), 'png'],
    [Buffer.alloc(1024 * 1024).subarray(4, 7), Buffer.alloc(8192).subarray(7, 11), 'svg'],
  ]) {
    value.set([0, 1, 2])
    data.set([255, 0, 0, 255])
    const src = { width: 1, height: 1, data }
    const render = { logo: { src, width: 3 } }
    const request = { value, format, encode: options, render }
    const matrix = encode(value, options)
    const expected = format === 'svg' ? toSVG(matrix, render) : await toPNG(matrix, render)
    const active = client.generate(request)
    const queued = client.generate(request)
    value.fill(42)
    data.fill(0)
    src.width = 99
    render.logo.width = 9

    for (const promise of [active, queued]) {
      const sent = worker.sent[0]
      const pixels = sent.render.logo.src.data
      assert(pixels instanceof (data instanceof Uint8ClampedArray ? Uint8ClampedArray : Uint8Array))
      for (const view of [sent.value, pixels]) {
        assert(view.buffer instanceof ArrayBuffer)
        assert.equal(view.buffer.byteLength, view.byteLength)
      }
      worker.release()
      assert.deepEqual(await promise, expected)
    }
    assert.deepEqual([...value], [42, 42, 42])
    assert.deepEqual([...data], [0, 0, 0, 0])
  }
  client.close()
})

test('worker snapshots preserve rejection of incompatible byte views', async () => {
  const worker = new LocalWorker()
  const client = createQRWorker(worker)
  const wrong = new Uint16Array(8).subarray(2, 6)
  const active = client.generate({ ...svg, value: new Uint8ClampedArray(4).subarray(1) })
  const queued = client.generate({ ...svg, render: { logo: { src: { width: 1, height: 1, data: wrong } } } })
  worker.release()
  await assert.rejects(active, { code: 'INVALID_INPUT' })
  worker.release()
  await assert.rejects(queued, { code: 'INVALID_OPTION' })
  client.close()
})

test('worker snapshots read nested properties once and use the actual byte storage', async () => {
  const worker = new LocalWorker()
  const client = createQRWorker(worker)
  const value = new Uint8Array(new SharedArrayBuffer(3))
  Object.defineProperty(value, 'buffer', { value: new ArrayBuffer(3) })
  const partial = new Uint8Array(32).subarray(8, 12)
  Object.defineProperty(partial, 'byteLength', { value: 32 })
  for (const pixels of [partial, new Uint8Array(4)]) {
    const reads = []
    value.set([1, 2, 3])
    pixels.set([255, 0, 0, 255])
    const src = { width: 1, height: 1, get data() { reads.push('data'); return pixels } }
    const logo = { width: 1, get src() { reads.push('src'); return src } }
    const render = { get logo() { reads.push('logo'); return logo } }
    const request = { ...svg, value, render }
    const first = client.generate(request)
    const second = client.generate(request)
    assert.deepEqual(reads, ['logo', 'src', 'data', 'logo', 'src', 'data'])
    value.fill(9)
    pixels.fill(0)
    for (const pending of [first, second]) {
      const sent = worker.sent[0]
      assert.deepEqual([...sent.value], [1, 2, 3])
      assert.equal(sent.render.logo.src.data.buffer.byteLength, 4)
      assert.deepEqual([...sent.render.logo.src.data], [255, 0, 0, 255])
      worker.release()
      await pending
    }
  }
  client.close()
})

test('copying a pixel subview does not turn invalid option arrays into records', async () => {
  const worker = new LocalWorker()
  const client = createQRWorker(worker)
  const logo = { width: 1, src: { width: 1, height: 1, data: new Uint8Array(8).subarray(4) } }
  for (const render of [Object.assign([], { logo }), { logo: Object.assign([], logo) }]) {
    const pending = client.generate({ ...svg, render })
    worker.release()
    await assert.rejects(pending, { code: 'INVALID_OPTION' })
  }
  client.close()
})
