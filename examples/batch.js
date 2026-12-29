import { createQRWorker } from 'qrcode-universal/worker'

// Vite resolves the worker URL relative to this module.
export async function generateBatch(values, signal) {
  const pool = createQRWorker(() => new Worker(new URL('./worker.js', import.meta.url), {
    type: 'module',
  }), { concurrency: 2, maxQueue: 8 })
  try {
    const output = []
    for (let offset = 0; offset < values.length; offset += 10) {
      const batch = values.slice(offset, offset + 10)
      const files = await Promise.all(batch.map(value => pool.generate({
        value, format: 'png', encode: { ecl: 'M' }, render: { size: 320 },
      }, signal)))
      output.push(...files)
    }
    return output
  } finally {
    pool.close()
  }
}
