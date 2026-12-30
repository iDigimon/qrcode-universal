# qrcode-universal · Guía de uso

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [Français](README.fr.md) · **Español**

`qrcode-universal` genera códigos QR en el navegador y en Node.js. Codifica los datos una sola vez y usa la misma matriz para generar un SVG o un PNG, dibujar en un Canvas o mostrar el código en componentes de Vue 2, Vue 3 y React. La biblioteca admite texto UTF-8, datos binarios, las 40 versiones del modelo 2, los cuatro niveles de corrección de errores y las ocho máscaras. El punto de entrada de JavaScript puro no requiere dependencias de terceros en tiempo de ejecución.

La [página principal](https://idigimon.github.io/qrcode-universal/) usa el idioma preferido del navegador. Si no hay coincidencias, se muestra en inglés. El navegador recuerda tu elección. Selecciona **Auto** para volver a la detección automática.

[Demo](https://idigimon.github.io/qrcode-universal/?lang=es)

| Objetivo | Guía |
| --- | --- |
| Crear una entrada, usar una etiqueta script o TypeScript | [Navegador y Node.js](es/recipes.md) |
| Elegir el modo, comprobar la capacidad y leer módulos | [Codificación y matriz](es/encoding.md) |
| Configurar tamaño, flujos PNG, degradados, logotipos y Path2D | [Renderizado y estilos](es/rendering.md) |
| Integrar Vue 2, Vue 3 o React e hidratar una vista previa SSR | [Componentes y SSR](es/components.md) |
| Generar lotes, limitar la cola y cancelar tareas | [Web Workers](es/workers.md) |
| Resolver errores y problemas de lectura | [Errores y soluciones](es/troubleshooting.md) |

El paquete funciona con **Node.js 16.0.0 o posterior**, tanto con ESM como con CommonJS. En Node.js 16, el codificador PNG usa automáticamente bloques sin comprimir en JavaScript puro, por lo que los archivos pueden ser más grandes que con la compresión nativa.

## Instalación

```sh
pnpm add qrcode-universal
```

## Ejecutar los ejemplos desde el código fuente

Para el desarrollo recomendamos Node.js 24 y pnpm 12. El campo `packageManager` y el archivo `pnpm-lock.yaml` del repositorio fijan las versiones de las herramientas y las dependencias.

```sh
pnpm install --frozen-lockfile
pnpm example:browser
```

Abre la dirección que muestra Vite para probar los degradados, añadir un logotipo, ajustar el nivel de corrección de errores, comparar las tres vistas previas y descargar las imágenes.

Activa el logotipo central para indicar una ruta relativa o una URL HTTPS. Ajusta el ancho, el alto, el radio de las esquinas y el margen interno en módulos del código QR. Si ocultas el fondo del logotipo, también se desactiva el margen interno. El modo CORS predeterminado es `anonymous`. Si la imagen procede de otro origen, su servidor debe permitir la solicitud mediante CORS.

Ejecuta `pnpm example:node` para generar en `examples/output/` un SVG y dos archivos PNG, uno de ellos mediante un flujo de datos. Para probar el paquete en otro proyecto antes de publicarlo, crea el archivo con `pnpm pack` e instálalo desde ese proyecto con `pnpm add /path/to/qrcode-universal-1.0.0.tgz`.

## Una matriz, tres formatos de salida

```js
import { encode, toSVG, toPNG, drawCanvas } from 'qrcode-universal'

const qr = encode('https://example.org/', { ecl: 'H' })
const svg = toSVG(qr, { size: 296 })
const png = await toPNG(qr, { size: 592 })  // Uint8Array

// Use a dedicated canvas. Resizing its backing store clears its contents.
const canvas = document.querySelector('canvas')
canvas.style.width = canvas.style.height = '296px'
drawCanvas(canvas, qr, { size: 296, pixelRatio: window.devicePixelRatio })
```

En Node.js puedes escribir el archivo directamente sin usar el DOM ni bibliotecas gráficas nativas.

```js
import { writeFile } from 'node:fs/promises'
import { encode } from 'qrcode-universal/core'
import { toPNG } from 'qrcode-universal/png'

const matrix = encode('¡Hola, mundo! 🚀')
await writeFile('hello.png', await toPNG(matrix))
```

Con CommonJS, usa `const { encode, toSVG } = require('qrcode-universal')`. Si no utilizas herramientas de compilación, copia `dist/qrcode-universal.iife.js` del paquete en el directorio de tu página, cárgalo con `<script src="./qrcode-universal.iife.js"></script>` y accede a la variable global `QRCodeUniversal`.

## Rutas de importación

Todas las rutas pertenecen al mismo paquete y admiten ESM, CommonJS y TypeScript. El punto de entrada principal no carga ningún framework. Instala solo la versión de Vue o React que utiliza tu aplicación.

| Ruta | Exportaciones principales |
| --- | --- |
| `qrcode-universal` | `encode`, `toSVG`, `toPNG`, `drawCanvas`, `checkLogoPlacement`, `LogoPlacementOptions`, `QRError` y tipos públicos |
| `qrcode-universal/core` | `encode`, `QRError` y tipos de codificación |
| `qrcode-universal/advanced` | `encodeOptimized` para combinar automáticamente varios modos de codificación por segmentos y `encodeKanji` para forzar el modo Kanji de QR |
| `qrcode-universal/svg` | `toSVG`, `getSVGParts` |
| `qrcode-universal/png` | `toPNG`, `toPNGStream` |
| `qrcode-universal/canvas` | `drawCanvas` |
| `qrcode-universal/browser` | `loadLogo` |
| `qrcode-universal/worker` | `createQRWorker`, `installQRWorker` |
| `qrcode-universal/vue2` | `QRCodeSVG` y `QRCodeCanvas` para Vue 2.7.16 |
| `qrcode-universal/vue3`, `qrcode-universal/vue` | Los mismos componentes para Vue 3.2 o posterior. Ambas rutas apuntan al mismo módulo. |
| `qrcode-universal/react` | Los mismos componentes para React 18 y 19 |

### Componentes

```vue
<script setup>
import { QRCodeSVG } from 'qrcode-universal/vue3'
</script>

<template>
  <QRCodeSVG value="https://example.org/" ecl="H" :size="296" label="Inscripción al evento" />
</template>
```

```jsx
import { QRCodeCanvas } from 'qrcode-universal/react'

export function Ticket({ url }) {
  return <QRCodeCanvas value={url} size={296} ssr="svg" label="Inscripción al evento" />
}
```

En Vue 2, importa los componentes desde `qrcode-universal/vue2` y regístralos localmente en la opción `components`. Las tres integraciones aceptan texto, bytes o una matriz ya codificada. Si pasas una matriz, omite las opciones de codificación. Para el renderizado en el servidor (SSR), se recomienda SVG. De forma predeterminada, el componente Canvas solo dibuja en el cliente. Con `ssr="svg"`, el código se puede escanear desde la primera carga mientras se prepara el Canvas.

`QRCodeSVG` conserva la URL del logotipo en el HTML del servidor y vuelve a comprobarla al montar el componente para detectar fallos previos a la hidratación. Al cambiar el estilo, Canvas reutiliza la solicitud en curso o la imagen cargada y no repite solicitudes fallidas. Si falla la carga, cambia `src` o `crossOrigin`, quita y vuelve a añadir el logotipo o monta de nuevo el componente para reintentarla. Gestiona los errores con `onLogoError` en React y Vue 3 TSX o con `logo-error` en las plantillas de Vue.

### Estilos y logotipo

```js
import { checkLogoPlacement, encode, toSVG, toPNG } from 'qrcode-universal'
import { loadLogo } from 'qrcode-universal/browser'

const qr = encode('https://example.org/', { ecl: 'H' })
const placement = { width: 5, borderRadius: 1 }
checkLogoPlacement(qr, placement)
const options = {
  size: 296,
  gradient: { type: 'radial', startColor: '#005948', endColor: '#0c2456' },
  logo: { ...placement, src: await loadLogo('/mark.svg') }
}
const svg = toSVG(qr, { ...options, idPrefix: 'ticket-42' })
const png = await toPNG(qr, options)
```

Para los degradados y los recortes con esquinas redondeadas en SVG, proporciona un `idPrefix` estable y único en la página. Tanto el renderizador SVG como los componentes admiten rutas relativas al mismo sitio y URL de imágenes HTTPS. Para exportar una imagen autónoma que funcione sin conexión, proporciona los píxeles RGBA8 ya decodificados con la estructura `{ width, height, data }`. En Node.js, la aplicación proporciona los píxeles y la biblioteca no realiza solicitudes de red.

Antes de cargar la imagen, `checkLogoPlacement` comprueba la posición del logotipo y su fondo en módulos. El fondo deja por defecto un módulo de margen a cada lado. En la versión 1, si omites `x` e `y` y usas un fondo con margen, el logotipo centrado mide por defecto 1 × 1 módulo. Las dimensiones explícitas nunca se reducen. Si se invade una zona reservada, se lanza `LOGO_OVERLAP`. La versión 7 reserva el centro, así que desplaza o quita el logotipo. Usa el nivel H, asegúrate de que ambos extremos del degradado contrasten con el fondo y comprueba la lectura en los dispositivos de destino.

### Opciones de codificación y renderizado

- `encode` usa `ecl: 'M'` de forma predeterminada. Según el contenido, elige un único segmento en modo numérico, alfanumérico o de bytes, selecciona la versión más pequeña posible y compara las ocho máscaras. Puedes fijar `version` entre 1 y 40 y `mask` entre 0 y 7. El texto que contiene caracteres no ASCII se codifica en UTF-8 con ECI 26. Los bytes se conservan sin cambios.
- `encodeOptimized` elige los segmentos mediante programación dinámica. Usa UTF-8 para extensiones de Shift_JIS como `①` y símbolos ambiguos como `～`. Con `kanji: false` se omite el modo Kanji y se siguen optimizando los segmentos numéricos y alfanuméricos. Si la plataforma no admite Shift_JIS, se omite automáticamente el modo Kanji y `encodeKanji` produce un error.
- El valor predeterminado de `size` es 256 píxeles, incluida la zona de silencio. El lado puede medir hasta 4096 píxeles. El margen `margin` debe ser de al menos cuatro módulos. De forma predeterminada, el código es negro sobre fondo blanco. `dark` y `light` admiten colores RGB de seis dígitos hexadecimales. `light` también admite `transparent`.
- `toPNG` siempre devuelve una promesa. El codificador usa la compresión nativa cuando está disponible y recurre a JavaScript puro en los demás casos. La opción `compression: 'store'` fuerza el uso de bloques sin comprimir. `toPNGStream` devuelve un iterador asíncrono que puedes pasar directamente a `pipeline` en Node.js.
- `toPNG` lee los píxeles del logotipo al invocarlo y `toPNGStream` los lee en la primera llamada a `next()`. Después puedes reutilizar los datos.
- `drawCanvas` usa un `pixelRatio` de 1 de forma predeterminada. Al montarse, los componentes usan la relación de píxeles del dispositivo salvo que indiques otro valor. La biblioteca detecta automáticamente si el entorno admite `Path2D`. También puedes asignar a `path2D` el valor `'off'` o una función que cree un trazado compatible. En Node.js, proporciona un Canvas con un contexto 2D compatible.
- `QRError.code` identifica los errores de codificación y renderizado. Por ejemplo, `DATA_TOO_LONG` indica que se ha superado la capacidad, `INVALID_SIZE` que falta espacio y `SVG_ID_REQUIRED` que falta el prefijo de los identificadores SVG. Los errores asíncronos se propagan a través de la promesa o del iterador.

### Segmentación mixta y escritura de PNG en flujo

El punto de entrada avanzado permite reducir el tamaño del código cuando el texto contiene secuencias largas de dígitos. Si se codifica en un único segmento de bytes, el contenido del ejemplo requiere la versión 2. Al dividirlo automáticamente en tres segmentos (numérico, de bytes y numérico), `encodeOptimized` permite usar la versión 1. Ambos casos utilizan el nivel de corrección de errores predeterminado, M.

```js
import { createWriteStream } from 'node:fs'
import { pipeline } from 'node:stream/promises'
import { encodeOptimized } from 'qrcode-universal/advanced'
import { toPNGStream } from 'qrcode-universal/png'

const qr = encodeOptimized('01234567890x01234567890')
await pipeline(toPNGStream(qr, { size: 580 }), createWriteStream('ticket.png'))
```

Para generar códigos por lotes en el navegador, usa `qrcode-universal/worker`. En el archivo del Worker, llama a `installQRWorker(self)`. En el hilo principal, pasa la instancia del Worker a `createQRWorker`. La llamada `await client.generate({ value, format: 'png' }, signal)` proporciona los bytes del PNG. Si eliges `'svg'`, obtendrás una cadena de texto. Al terminar, llama a `client.close()` para detener el Worker.

`generate` solo copia los bytes visibles en cada vista de los datos de entrada y de los píxeles del logotipo, incluso con `SharedArrayBuffer`. Pausa las escrituras simultáneas durante la llamada.

## Ejemplos y comprobaciones

El directorio `examples/` del repositorio incluye la página `vanilla.html`, que puedes abrir directamente después de compilar, una demo interactiva, un ejemplo de exportación de archivos con Node.js, una cola de tareas para Web Workers, un ejemplo de React en JSX y componentes de archivo único para Vue 2 y Vue 3.

```sh
pnpm typecheck
pnpm test
pnpm test:coverage
pnpm exec playwright install chromium firefox webkit
pnpm test:browser
pnpm test:pack
pnpm bench
```

Las pruebas de navegador comprueban la demo, el script IIFE, el Worker, la hidratación tras el renderizado en el servidor en las tres integraciones y la lectura del código tras las actualizaciones. `pnpm test:coverage` genera el informe `coverage/lcov.info`.

Las pruebas de instalación usan el mismo paquete en seis proyectos temporales y requieren acceso al registro de dependencias. `pnpm test:pack --browser` también comprueba el SSR, la hidratación y las actualizaciones con React 18 y Vue 3.2 en Chromium. Ejecuta `pnpm test:pack --keep` para conservar el paquete verificado en `artifacts/`.

## Licencia

Este proyecto se distribuye bajo la licencia MIT. El codificador se basa en [QR Code generator v1.8.0](https://github.com/nayuki/QR-Code-generator/tree/v1.8.0/typescript-javascript) de Project Nayuki. La licencia original se encuentra en `src/core/vendor/LICENSE` y se incluye en el paquete como `dist/LICENSE.nayuki`.
