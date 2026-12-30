# Generación por lotes con Web Workers

[Documentación](../README.es.md) · [Demo](https://idigimon.github.io/qrcode-universal/?lang=es)

[English](../en/workers.md) · [简体中文](../zh-CN/workers.md) · [繁體中文](../zh-TW/workers.md) · [日本語](../ja/workers.md) · [Français](../fr/workers.md) · **Español**

**En este capítulo**

- [Conectar dos módulos](#section-1)
- [Solicitud y resultado](#section-2)
- [Limitar la cola](#section-3)
- [Cancelación y cierre](#section-4)

Usa `qrcode-universal/worker` si la generación de varias imágenes bloquea la interfaz. Cada worker dedicado del navegador ejecuta la función `encode` habitual y produce SVG o PNG. Para una sola vista previa, el hilo principal evita el coste de iniciar un worker.

<a name="section-1"></a>

## Conectar dos módulos

Coloca estos archivos en la misma carpeta de una aplicación que empaquete workers de tipo módulo, por ejemplo con Vite. Sirve la aplicación por HTTP. El worker registra el controlador una sola vez. `installQRWorker(self)` devuelve una función que lo elimina.

`qr.worker.js`

```js
import { installQRWorker } from 'qrcode-universal/worker'

installQRWorker(self)
```

`main.js`

```js
import { createQRWorker } from 'qrcode-universal/worker'

const worker = new Worker(new URL('./qr.worker.js', import.meta.url), {
  type: 'module',
})
const client = createQRWorker(worker)
try {
  const bytes = await client.generate({
    value: 'TICKET-42',
    format: 'png',
    encode: { ecl: 'Q' },
    render: { size: 348 },
  })
  const svg = await client.generate({ value: 'TICKET-42', format: 'svg' })
  console.log(bytes[0], svg.startsWith('<svg')) // 137 true
} finally {
  client.close()
}
```

<a name="section-2"></a>

## Solicitud y resultado

`client.generate(request, signal?)` → `Promise<PNGBytes>` / `Promise<string>`

| `QRRequest` | Tipo | Uso |
| --- | --- | --- |
| `value` | `string` / `Uint8Array` | Obligatorio. Pasa el contenido original. La matriz contiene una función y no se puede clonar. |
| `format` | `'png'` / `'svg'` | Obligatorio. Devuelve los bytes PNG o una cadena SVG. |
| `encode?` | `EncodeOptions` | `version`, `ecl`, `mask`, `mode` |
| `render?` | `PNGOptions` / `SVGOptions` | `png` → `PNGOptions` · `svg` → `SVGOptions` |

Importa los tipos `QRRequest`, `QRWorkerClient` y `QRWorkerScope` desde el módulo worker. Para un logotipo en PNG, llama a `loadLogo` en la página y envía los píxeles. El worker no tiene acceso al DOM de la página.

`generate` copia los bytes de entrada y los píxeles del logotipo durante la llamada, aunque la tarea quede en cola o las vistas usen `SharedArrayBuffer`. Solo se copian los bytes que abarca cada vista. Pausa las escrituras simultáneas durante la llamada. Cuando esta termine, puedes reutilizar los datos originales. Solo se transfiere el nuevo búfer de salida del PNG.

<a name="section-3"></a>

## Limitar la cola

`createQRWorker(source, { concurrency: 1, maxQueue: 32 })` → `QRWorkerClient`

- `concurrency` · De 1 a 32. Cada worker procesa una tarea a la vez. A partir de dos, pasa una función que cree un Worker nuevo en cada llamada.
- `maxQueue` · Entero seguro no negativo que cuenta solo las tareas en espera. Con `0`, se rechazan las nuevas solicitudes si todos los workers están ocupados. Por defecto se admiten 32 tareas en espera además de la activa.

Con dos workers y ocho plazas en espera, envía como máximo diez tareas a la vez a este grupo dedicado. Espera a que termine `consume` antes de enviar el siguiente lote para limitar la memoria usada. `Promise.all` mantiene el orden de entrada.

```js
import { createQRWorker } from 'qrcode-universal/worker'

export async function exportBatch(values, consume, signal) {
  const pool = createQRWorker(
    () => new Worker(new URL('./qr.worker.js', import.meta.url), { type: 'module' }),
    { concurrency: 2, maxQueue: 8 },
  )
  try {
    for (let i = 0; i < values.length; i += 10) {
      const results = await Promise.all(values.slice(i, i + 10).map(value =>
        pool.generate({ value, format: 'png', render: { size: 320 } }, signal)
      ))
      await consume(results, i)
    }
  } finally {
    pool.close()
  }
}
```

<a name="section-4"></a>

## Cancelación y cierre

```js
import { exportBatch } from './batch.js'

const controller = new AbortController()
const timer = setTimeout(() => controller.abort(), 5000)
try {
  await exportBatch(['A', 'B', 'C'], (files, offset) => {
    console.log(offset, files.map(file => file.byteLength))
  }, controller.signal)
} catch (error) {
  if (!controller.signal.aborted || error !== controller.signal.reason) throw error
} finally {
  clearTimeout(timer)
}
```

Guarda el ejemplo anterior como `batch.js`. Al cancelar, la promesa se rechaza con `signal.reason` y las tareas pendientes salen de la cola de inmediato. La codificación síncrona ya iniciada ocupa el worker hasta que llega la respuesta, que se descarta. La señal no cancela `consume`.

Una `RangeError` indica que la cola está llena. Si falla la codificación o el renderizado, la tarea se rechaza con `QRError`. Un evento `error` o `messageerror` cierra el grupo completo. `close()` rechaza las tareas pendientes y termina los workers recibidos. Se puede llamar de nuevo a `close()`, pero el cliente no se puede reutilizar.

---

[← Componentes y SSR](components.md) · [Documentación](../README.es.md) · [Errores y soluciones →](troubleshooting.md)
