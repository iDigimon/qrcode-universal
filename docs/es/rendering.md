# Renderizado y estilos de los códigos QR

[Documentación](../README.es.md) · [Demo](https://idigimon.github.io/qrcode-universal/?lang=es)

[English](../en/rendering.md) · [简体中文](../zh-CN/rendering.md) · [繁體中文](../zh-TW/rendering.md) · [日本語](../ja/rendering.md) · [Français](../fr/rendering.md) · **Español**

**En este capítulo**

- [Dimensiones, márgenes y alineación de píxeles](#section-1)
- [Colores y degradados](#section-2)
- [Marcado SVG y elementos reutilizables](#section-3)
- [Bytes de PNG y salida en flujo](#section-4)
- [Canvas y relación de píxeles del dispositivo](#section-5)
- [Origen y carga del logotipo](#section-6)
- [Posición del logotipo y protección de los patrones funcionales](#section-7)
- [Solución de errores](#section-8)

Codifica los datos una sola vez. Puedes reutilizar la misma matriz `QRMatrix` para cambiar los colores, el tamaño o el formato. Usa SVG para gráficos escalables, PNG para obtener los bytes de una imagen y Canvas para actualizar una vista previa en el mismo lugar.

```js
import { encode, toSVG, toPNG } from 'qrcode-universal'

const qr = encode('https://example.org/', { version: 3, ecl: 'H' })
const style = { size: (qr.size + 8) * 8, margin: 4, dark: '#183c34' }
const svg = toSVG(qr, style)
const png = await toPNG(qr, style)
```

<a name="section-1"></a>

## Dimensiones, márgenes y alineación de píxeles

Un módulo es una casilla de la cuadrícula. `qr.size` indica el número de módulos por lado, sin contar la zona de silencio. `size` es la longitud total de un lado de la imagen, incluida esa zona. Admite un entero de 1 a 4096 y su valor predeterminado es 256. `margin` indica el ancho de la zona de silencio en **cada lado**, en módulos enteros. Tanto el valor predeterminado como el mínimo son 4.

En SVG y PNG, `side` equivale a `size`. Canvas usa `Math.round(size * pixelRatio)`. El renderizador calcula el mayor número entero de píxeles por módulo que permite que el código quepa en la imagen y después lo centra.

```text
scale = floor(side / (qr.size + 2 * margin))
origin = floor((side - qr.size * scale) / 2)
```

`side` debe permitir al menos un píxel por módulo, incluidos los dos márgenes, sin superar los 4096 píxeles. En el ejemplo, la versión 3 tiene 29 módulos por lado. Con un lado de 296 píxeles, cada módulo mide 8 píxeles y el origen se desplaza 32 píxeles. Con 257 píxeles, la escala es 6 y el desplazamiento es 41. Si sobra un píxel al repartir el espacio, se añade a los márgenes derecho e inferior.

<a name="section-2"></a>

## Colores y degradados

Los colores predeterminados son `#000000` para `dark` y `#ffffff` para `light`. Usa `#` seguido de seis dígitos hexadecimales. Solo `light` admite también `'transparent'`. Si el código tiene fondo transparente, comprueba el contraste con la superficie en la que se mostrará.

La opción `gradient` sustituye el color uniforme del primer plano. Define tanto `startColor` como `endColor`. El degradado `'linear'` va de la esquina superior izquierda a la esquina inferior derecha del código. El degradado `'radial'` parte del centro y alcanza su color final a un radio igual a la mitad del ancho del código. Ambos excluyen la zona de silencio. Ni el color uniforme ni los extremos del degradado pueden coincidir con el color de un fondo opaco. Superar esta comprobación no garantiza un contraste suficiente.

<a name="section-3"></a>

## Marcado SVG y elementos reutilizables

`toSVG` devuelve de forma síncrona una cadena con el SVG completo. Los degradados y los logotipos con un `borderRadius` mayor que cero requieren un `idPrefix` que contenga al menos un carácter distinto de un espacio en blanco. Usa un prefijo diferente para cada SVG incrustado en la página y mantenlo estable entre el servidor y el cliente. El renderizador convierte los bytes UTF-8 del prefijo a hexadecimal y añade los sufijos `-fg` y `-clip` para generar los identificadores.

```js
import { encode } from 'qrcode-universal/core'
import { getSVGParts, toSVG } from 'qrcode-universal/svg'

const qr = encode('https://example.org/', { version: 3, ecl: 'H' })
const options = {
  size: 296,
  gradient: { type: 'linear', startColor: '#192853', endColor: '#6a1c7d' },
  idPrefix: 'ticket-42',
}
const markup = toSVG(qr, options)
const parts = getSVGParts(qr, options)
console.log(parts.scale, parts.origin, parts.gradient.id)
```

`getSVGParts` devuelve la geometría y las referencias necesarias para construir tu propio árbol de elementos SVG. Los campos opcionales aparecen al activar las funciones correspondientes.

| Campo | Significado |
| --- | --- |
| `size`, `origin`, `scale` | Longitud de un lado de la imagen en píxeles, desplazamiento desde los bordes superior e izquierdo en píxeles y número de píxeles por módulo. |
| `dark`, `light` | Colores normalizados del primer plano y del fondo. |
| `d` | Segmentos horizontales en coordenadas de módulos. Usa `fill="none"`, un trazo de un módulo de ancho y extremos de tipo `butt`. |
| `gradient?` | `type`, `startColor`, `endColor`, el identificador `id` generado y el ancho de la cuadrícula en `modules`. Usa `url(#…)` para aplicar el degradado al trazo. |
| `logo?` | `href`, `x`, `y`, `width`, `height`, `borderRadius` y los campos opcionales `clipId` y `crossOrigin`. La geometría se expresa en módulos. |
| `logo.plate?` | Rectángulo de fondo del logotipo con `x`, `y`, `width` y `height` en módulos y un color de relleno `fill`. |

Dibuja el fondo en píxeles de salida. Sustituye las variables de `translate(origin origin) scale(scale)` por los valores devueltos y aplica la transformación al trazado, al fondo del logotipo y a la imagen. Si existe `clipId`, usa `url(#…)` para referenciar el trazado de recorte. El trazado del código incluye los módulos situados bajo el logotipo, así que dibuja su fondo y su imagen al final.

<a name="section-4"></a>

## Bytes de PNG y salida en flujo

`toPNG` devuelve una promesa de tipo `Promise<PNGBytes>`. Cada resultado es un `Uint8Array` con su propio `ArrayBuffer` y se puede usar directamente en `new Blob([bytes], { type: 'image/png' })`. La generación de PNG funciona sin DOM ni Canvas. Los colores uniformes usan escala de grises o color indexado de 1 bit. Los degradados y logotipos activan el modo RGB o RGBA.

```js
import { createWriteStream } from 'node:fs'
import { pipeline } from 'node:stream/promises'
import { encode } from 'qrcode-universal/core'
import { toPNG, toPNGStream } from 'qrcode-universal/png'

const qr = encode('https://example.org/')
const bytes = await toPNG(qr, { size: 512, compression: 'store' })
await pipeline(toPNGStream(qr, { size: 2048 }), createWriteStream('ticket.png'))
```

`compression: 'auto'` usa la compresión deflate nativa cuando están disponibles tanto `CompressionStream` como `ReadableStream`. En otros entornos escribe bloques sin comprimir en JavaScript. `'store'` siempre usa bloques sin comprimir. Si la compresión nativa falla durante la ejecución, la operación devuelve un error.

`toPNGStream` devuelve un generador asíncrono que valida los parámetros en la primera lectura. Lee todos los bloques en orden para obtener un único PNG completo. Si sales del bucle `for await` antes de terminar, se cancela la compresión en curso. Descarta los datos parciales si la iteración falla o se interrumpe.

Puedes usar matrices de píxeles del logotipo creadas en otro iframe. `toPNG` lee los píxeles al invocarlo y `toPNGStream` en la primera llamada a `next()`. Cuando vuelve la llamada correspondiente, puedes reutilizar la matriz de origen sin esperar a que termine la compresión.

<a name="section-5"></a>

## Canvas y relación de píxeles del dispositivo

`drawCanvas(canvas, qr, options)` reinicia el búfer de dibujo y su tipo de retorno es `void`. Usa un Canvas dedicado y define por separado sus dimensiones en CSS. `pixelRatio` debe ser un número finito positivo y su valor predeterminado es 1. Este ejemplo de navegador limita la relación de píxeles del dispositivo para respetar el tamaño máximo del búfer.

```js
import { encode, drawCanvas } from 'qrcode-universal'

const canvas = document.createElement('canvas')
document.body.append(canvas)
const size = 296
canvas.style.width = canvas.style.height = size + 'px'
const pixelRatio = Math.min(window.devicePixelRatio || 1, 4096 / size)
drawCanvas(canvas, encode('https://example.org/'), { size, pixelRatio })
```

### Path2D y Canvas en el servidor

`path2D: 'auto'` usa un trazado nativo compatible si está disponible. De lo contrario, dibuja cada tramo horizontal mediante `fillRect`. Usa `'off'` para forzar el dibujo con rectángulos o proporciona una función que devuelva un trazado nuevo con el método `rect()` en cada llamada. Cada Canvas conserva un trazado en caché. Si solo cambia el color, mantén el mismo contexto, objeto de matriz, función de creación y geometría para reutilizar el trazado.

En Node.js, instala una implementación compatible por separado, por ejemplo con `pnpm add @napi-rs/canvas`. Usa su propio constructor de trazados. El contexto 2D debe admitir `fillRect` y `fillStyle`. Los degradados requieren el método de creación correspondiente y `addColorStop`. Los logotipos también requieren `getImageData` y `putImageData`.

```js
import { createCanvas, Path2D } from '@napi-rs/canvas'
import { encode, drawCanvas } from 'qrcode-universal'

const canvas = createCanvas(1, 1)
const qr = encode('https://example.org/')
const path2D = () => new Path2D()
drawCanvas(canvas, qr, { size: 512, path2D })
drawCanvas(canvas, qr, { size: 512, path2D, dark: '#192853' })
```

<a name="section-6"></a>

## Origen y carga del logotipo

SVG admite una URL o píxeles decodificados en `logo.src`. La URL se conserva como referencia externa. Usa una ruta relativa o una URL HTTPS sin credenciales incrustadas. No se admiten URL que empiecen por dos barras ni los esquemas HTTP, `data:` o `blob:`. PNG y Canvas requieren píxeles decodificados. Al proporcionar píxeles al renderizador SVG, este incrusta un PNG en el documento para poder usarlo sin conexión.

Para probar este ejemplo en el navegador, coloca `mark.svg` en el mismo directorio que la página. `loadLogo` decodifica la imagen en un Canvas independiente. El valor predeterminado de `crossOrigin` es `'anonymous'`. Para enviar credenciales, usa `'use-credentials'` y comprueba que el servidor permita la solicitud mediante CORS. Llama a `controller.abort()` para cancelar una carga pendiente. Si el SVG hace referencia a una imagen externa, `logo.crossOrigin` define el atributo correspondiente de la imagen.

Importa `checkLogoPlacement(qr, options?)` y el tipo `LogoPlacementOptions` desde `qrcode-universal`. La función comprueba el recuadro y su fondo de forma síncrona sin descargar ni decodificar la imagen. Si todo es correcto, devuelve `void`. En caso de error, lanza un `QRError` con el código `INVALID_INPUT` si la matriz no es válida, `INVALID_OPTION` si la geometría no es válida o `LOGO_OVERLAP` si hay un solapamiento o se exceden los límites.

```js
import { checkLogoPlacement, encode, toPNG, toSVG } from 'qrcode-universal'
import { loadLogo } from 'qrcode-universal/browser'

const qr = encode('https://example.org/', { version: 3, ecl: 'H' })
const placement = { width: 5, padding: 1, borderRadius: 1 }
checkLogoPlacement(qr, placement)

const controller = new AbortController()
const src = await loadLogo('./mark.svg', {
  signal: controller.signal,
  crossOrigin: 'anonymous',
})
const logo = { ...placement, src }

const png = await toPNG(qr, { size: 296, logo })
const svg = toSVG(qr, { size: 296, logo, idPrefix: 'badge-42' })
```

En Node.js, proporciona directamente un objeto `LogoPixels`. Las dimensiones `width` y `height` de la imagen original son números enteros de 1 a 4096 **en píxeles**. `data` debe ser un `Uint8Array` o un `Uint8ClampedArray` de exactamente `4 * width * height` bytes, con filas RGBA8 contiguas sin relleno y alfa sin premultiplicar. Este ejemplo usa dos píxeles de distintos colores.

```js
import { encode, toSVG } from 'qrcode-universal'

const src = {
  width: 2, height: 1,
  data: Uint8Array.of(25, 40, 83, 255, 106, 28, 125, 255),
}
const qr = encode('https://example.org/', { version: 3, ecl: 'H' })
const svg = toSVG(qr, { size: 296, logo: { src, width: 4, height: 2 } })
```

<a name="section-7"></a>

## Posición del logotipo y protección de los patrones funcionales

El recuadro del logotipo se mide en **módulos**. La imagen se centra en el recuadro y conserva sus proporciones originales.

| Opción | Valores predeterminados y límites |
| --- | --- |
| `width`, `height` | Enteros positivos. Una dimensión fija ambos lados. Las dimensiones indicadas nunca se reducen. Si omites las dos, cada lado mide `2 * Math.ceil(qr.size / 20) - 1` por defecto. En la versión 1 mide 1 si omites `x` e `y`, activas el fondo y `padding` es mayor que 0. |
| `x`, `y` | Posición de la esquina superior izquierda con respecto al código, sin contar el margen. El logotipo se centra de forma predeterminada. Se permiten desplazamientos fraccionarios. |
| `excavate` | `true` dibuja un fondo opaco del color `light`, o blanco si el fondo del código es transparente. `false` superpone la imagen directamente e ignora el margen interno. |
| `padding` | El margen interno predeterminado es de 1 por lado. Debe ser mayor o igual que 0. El fondo se amplía hacia afuera hasta los límites de los módulos. |
| `borderRadius` | El radio predeterminado es 0. No puede ser negativo ni superar la mitad del lado más corto del recuadro. |

El recuadro y su fondo deben quedar completamente dentro del código y evitar todos los módulos funcionales, incluso los claros. En la versión 7, hasta un logotipo centrado de un solo módulo se solapa con un patrón de alineación. Desplázalo o quítalo. Para un código con logotipo, empieza con `ecl: 'H'` y prueba a escanear la imagen al tamaño real de visualización o impresión.

<a name="section-8"></a>

## Solución de errores

Consulta `QRError.code`. SVG y Canvas lanzan errores de forma síncrona. Usa `await` con `loadLogo` y `toPNG` dentro del bloque `try`. Para la salida en flujo, incluye todo el bucle dentro de ese bloque.

| Código | Comprobación o solución |
| --- | --- |
| `INVALID_INPUT` | Pasa una matriz obtenida con `encode()`. |
| `INVALID_OPTION` | Revisa el formato de los colores, el contraste, el margen, la relación de píxeles, la compresión y los datos del logotipo. |
| `INVALID_SIZE` | Aumenta el tamaño de salida o reduce la relación de píxeles si el búfer supera los 4096 píxeles por lado. |
| `SVG_ID_REQUIRED` | Proporciona un `idPrefix` estable y único. |
| `LOGO_LOAD_FAILED` | Comprueba las API del navegador, la disponibilidad de la URL, las reglas CORS y posibles cancelaciones. |
| `LOGO_OVERLAP` | Aleja el logotipo de los patrones reservados o reduce el espacio que ocupa. |
| `CANVAS_UNAVAILABLE` | Comprueba el contexto 2D y las operaciones necesarias para el estilo elegido. |
| `PNG_ENCODE_FAILED` | Descarta los datos parciales y vuelve a intentarlo con `compression: 'store'` si procede. |

---

[← Codificación y matriz](encoding.md) · [Documentación](../README.es.md) · [Componentes y SSR →](components.md)
