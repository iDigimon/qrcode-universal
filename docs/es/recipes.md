# Ejemplos para el navegador y Node.js

[Documentación](../README.es.md) · [Demo](https://idigimon.github.io/qrcode-universal/?lang=es)

[English](../en/recipes.md) · [简体中文](../zh-CN/recipes.md) · [繁體中文](../zh-TW/recipes.md) · [日本語](../ja/recipes.md) · [Français](../fr/recipes.md) · **Español**

**En este capítulo**

- [1. Instalar el paquete](#section-1)
- [2. Guardar la entrada en SVG y PNG](#section-2)
- [3. Mostrar el código en una página HTML](#section-3)
- [4. Previsualizar y descargar en el navegador](#section-4)
- [5. TypeScript](#section-5)

Partimos de la URL de una entrada. El primer ejemplo crea dos archivos a partir de una matriz. Los demás ejemplos son independientes, así que puedes ir directamente al entorno que utilizas.

<a name="section-1"></a>

## 1. Instalar el paquete

```sh
pnpm add qrcode-universal
```

Si usas npm, ejecuta `npm install qrcode-universal`. Un solo paquete incluye todas las rutas de importación. Con JavaScript puro puedes prescindir de React, Vue y las bibliotecas gráficas nativas. El paquete admite Node.js 16.0.0 o posterior. Para compilar el repositorio se usan herramientas más recientes.

**Para probar una copia local**, usa Node.js 24 en el repositorio y ejecuta `pnpm install --frozen-lockfile` y luego `pnpm pack`. En otra aplicación ejecuta `pnpm add /absolute/path/to/qrcode-universal-1.0.0.tgz` con la ruta real del archivo generado.

<a name="section-2"></a>

## 2. Guardar la entrada en SVG y PNG

Guarda el código en `ticket.mjs` y ejecuta `node ticket.mjs` en un directorio con permisos de escritura. La extensión activa ESM incluso en un proyecto CommonJS.

```js
import { writeFile } from 'node:fs/promises'
import { encode, toSVG, toPNG } from 'qrcode-universal'

const qr = encode('https://example.org/t/42', { ecl: 'H' })
const style = {
  size: (qr.size + 8) * 8,
  gradient: { type: 'linear', startColor: '#183c34', endColor: '#23598b' },
}

await writeFile('ticket.svg', toSVG(qr, { ...style, idPrefix: 'ticket-42' }))
await writeFile('ticket.png', await toPNG(qr, style))
console.log(qr.version, qr.size, qr.mode, style.size)
```

**Resultado esperado** · `3 29 byte 296`. Los 29 módulos más cuatro de margen a cada lado suman 37 celdas. A ocho píxeles por celda, la imagen mide 296 × 296 píxeles. Ambas imágenes deben devolver `https://example.org/t/42` al escanearlas. La codificación no accede a esa URL.

![ticket.png](../assets/ticket.png)

### CommonJS

Guarda el archivo como `ticket.cjs` y ejecuta `node ticket.cjs`. Las rutas públicas son las mismas con `require`. La generación de PNG es asíncrona en ambos formatos de módulo.

```js
const { encode } = require('qrcode-universal/core')
const { toPNG } = require('qrcode-universal/png')
const { writeFile } = require('node:fs/promises')

toPNG(encode('TICKET-42'))
  .then(bytes => writeFile('ticket-42.png', bytes))
  .catch(error => {
    console.error(error)
    process.exitCode = 1
  })
```

<a name="section-3"></a>

## 3. Mostrar el código en una página HTML

Copia `node_modules/qrcode-universal/dist/qrcode-universal.iife.js` junto a `index.html` y abre directamente la siguiente página. El script expone las funciones principales y `loadLogo` en la variable global `QRCodeUniversal`. Para la codificación avanzada, los flujos, los workers y los componentes, usa módulos.

```html
<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>Ticket 42</title>
<canvas role="img" aria-label="Ticket 42"></canvas>
<script src="./qrcode-universal.iife.js"></script>
<script>
  const { encode, drawCanvas } = QRCodeUniversal
  const canvas = document.querySelector('canvas')
  const qr = encode('https://example.org/t/42', { ecl: 'H' })
  canvas.style.width = canvas.style.height = '296px'
  drawCanvas(canvas, qr, { size: 296, pixelRatio: Math.min(devicePixelRatio, 3) })
</script>
</html>
```

<a name="section-4"></a>

## 4. Previsualizar y descargar en el navegador

Usa una herramienta como Vite para resolver la importación del paquete. La vista previa de 296 px y el archivo de 592 px comparten una matriz. El archivo se genera con `toPNG`, de modo que ni el CSS ni la densidad de pantalla afectan a sus dimensiones.

`index.html`

```html
<canvas id="preview" role="img" aria-label="Ticket 42"></canvas>
<button id="save" type="button">Download PNG</button>
<output id="status" aria-live="polite"></output>
<script type="module" src="./main.js"></script>
```

`main.js`

```js
import { encode, drawCanvas, toPNG } from 'qrcode-universal'

const qr = encode('https://example.org/t/42', { ecl: 'H' })
const save = document.querySelector('#save')
const status = document.querySelector('#status')
drawCanvas(document.querySelector('#preview'), qr, { size: 296 })

save.onclick = async () => {
  save.disabled = true
  status.textContent = ''
  try {
    const bytes = await toPNG(qr, { size: 592 })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }))
    link.download = 'ticket.png'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  } catch (error) {
    status.textContent = error.message
  } finally {
    save.disabled = false
  }
}
```

<a name="section-5"></a>

## 5. TypeScript

El paquete incluye las declaraciones de tipos. Para Node.js, configura `module` y `moduleResolution` con `NodeNext`. Con un empaquetador puedes usar `module: "ESNext"` y `moduleResolution: "Bundler"`. Importa los tipos con `import type`. La entrada principal y este ejemplo funcionan sin `lib.dom`.

```ts
import { encode, toPNG } from 'qrcode-universal'
import type { EncodeOptions, Input, PNGBytes, QRMatrix } from 'qrcode-universal'

export async function makeTicket(value: Input, options: EncodeOptions = {}): Promise<PNGBytes> {
  const qr: QRMatrix = encode(value, options)
  return toPNG(qr, { size: (qr.size + 8) * 6 })
}
```

En el navegador, incluye los tipos DOM. Compila el worker por separado con los tipos `WebWorker`. Un `Buffer` de Node.js ya es un `Uint8Array`. Pasa la vista directamente para conservar el desplazamiento y la longitud.

---

[Documentación](../README.es.md) · [Codificación y matriz →](encoding.md)
