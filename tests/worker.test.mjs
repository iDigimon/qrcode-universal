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
