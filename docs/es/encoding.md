# Codificar datos en una matriz QR

[Documentación](../README.es.md) · [Demo](https://idigimon.github.io/qrcode-universal/?lang=es)

[English](../en/encoding.md) · [简体中文](../zh-CN/encoding.md) · [繁體中文](../zh-TW/encoding.md) · [日本語](../ja/encoding.md) · [Français](../fr/encoding.md) · **Español**

**En este capítulo**

- [API y opciones](#section-1)
- [Texto, bytes y selección del modo](#section-2)
- [UTF-8 y ECI 26](#section-3)
- [Capacidad, corrección de errores y máscara](#section-4)
- [Leer la matriz y calcular sus dimensiones](#section-5)
- [Optimizar texto mixto](#section-6)
- [Forzar el modo kanji QR](#section-7)
- [Gestionar errores](#section-8)

Llama a `encode(value, options?)` para crear un único código QR de modelo 2. La codificación es síncrona y no necesita el DOM. Puedes reutilizar la matriz al cambiar de formato, de colores o de tamaño en píxeles.

```js
import { encode, toSVG, toPNG } from 'qrcode-universal'

const qr = encode('https://example.org/', { ecl: 'H' })
console.log(qr.version, qr.size, qr.mode) // 3 29 'byte'
const svg = toSVG(qr, { size: 296 })
const png = await toPNG(qr, { size: 592 })
```

<a name="section-1"></a>

## API y opciones

Importa `encode` desde la raíz del paquete o desde `qrcode-universal/core`. El módulo principal de codificación también exporta `QRError` y los tipos `Input`, `EncodeOptions`, `Mode`, `Ecl`, `Mask`, `QRMatrix` y `QRErrorCode`. Las tres funciones de codificación devuelven una `QRMatrix`.

| Campo de `EncodeOptions` | Valores admitidos | Valor predeterminado |
| --- | --- | --- |
| `version` | Entero del 1 al 40 | Si se omite, la versión más pequeña en la que quepan los datos |
| `ecl` | Tipo `Ecl` con valor `'L'`, `'M'`, `'Q'` o `'H'` | `'M'` |
| `mode` | `'auto'` o un valor de `Mode` entre `'numeric'`, `'alphanumeric'` y `'byte'` | `'auto'` |
| `mask` | `'auto'` o un entero de tipo `Mask` del 0 al 7 | `'auto'` |

El módulo `/advanced` exporta `encodeOptimized(text, options?)`, `encodeKanji(text, options?)` y el tipo `AdvancedOptions = Omit<EncodeOptions, 'mode'>`. Ambas funciones requieren una cadena y rechazan la propiedad `mode`, incluso si se especifica `mode: 'auto'`.

Para `encodeOptimized`, el tipo exportado `OptimizeOptions` amplía `AdvancedOptions` con `kanji?: boolean` (`true` de forma predeterminada).

```ts
import { encode, type EncodeOptions, type Input, type QRMatrix } from 'qrcode-universal/core'
import { encodeOptimized, type OptimizeOptions } from 'qrcode-universal/advanced'

const value: Input = '00042'
const options: EncodeOptions = { ecl: 'M', mode: 'numeric', mask: 'auto' }
const qr: QRMatrix = encode(value, options)
const advanced: OptimizeOptions = { ecl: 'M', version: 1 }
const compact: QRMatrix = encodeOptimized('01234567890x01234567890', advanced)
```

<a name="section-2"></a>

## Texto, bytes y selección del modo

`Input` admite una cadena `string` o un `Uint8Array` de longitud distinta de cero. Usa cadenas para los identificadores que empiezan por cero. El codificador conserva los espacios, las mayúsculas, las minúsculas y la forma de normalización Unicode original. Los sustitutos UTF-16 sin pareja son inválidos.

Con `mode: 'auto'`, `encode` crea un único segmento de datos para toda la entrada. Aplica las siguientes reglas en orden.

1. **Numérico** admite únicamente los dígitos ASCII `0–9`.
2. **Alfanumérico** admite los dígitos ASCII, las mayúsculas `A–Z`, el espacio normal y los caracteres `$%*+-./:`.
3. **Bytes** convierte el resto del texto a UTF-8 y admite cualquier secuencia de bytes.

Si fuerzas un modo, toda la entrada debe poder representarse en él. Las entradas binarias solo admiten `'auto'` y `'byte'`. Puedes usar un `Buffer` de Node.js como `Uint8Array`. El codificador solo copia los bytes de la vista recibida. Si tienes un `ArrayBuffer`, un `DataView` u otro tipo de matriz tipada, crea antes un `Uint8Array` conservando el desplazamiento y la longitud en bytes que te interesan.

```js
import { encode } from 'qrcode-universal/core'

console.log(encode('00042').mode) // numeric
console.log(encode('ORDER-042').mode) // alphanumeric
console.log(encode('Order-042').mode) // byte
console.log(encode('00042', { mode: 'byte' }).mode) // byte

const frame = Uint8Array.of(99, 0, 255, 1, 99)
const qr = encode(frame.subarray(1, 4)) // Encodes 0, 255, 1
frame.fill(0) // The matrix is unchanged.
```

<a name="section-3"></a>

## UTF-8 y ECI 26

En modo de bytes, el texto con caracteres ajenos a ASCII añade un indicador ECI 26 de 12 bits para declarar el uso de UTF-8. Las cadenas ASCII y los bytes sin procesar no llevan este indicador. Con el nivel M predeterminado, en la versión 1 caben 14 bytes sin procesar. En este ejemplo, los mismos bytes con el indicador ECI requieren la versión 2.

```js
import { encode } from 'qrcode-universal/core'

const text = '二维码🚀a'
const bytes = new TextEncoder().encode(text)
console.log(bytes.length) // 14
console.log(encode(text).version) // 2
console.log(encode(bytes).version) // 1
```

Pasa una cadena para indicar al lector que debe interpretar los datos como UTF-8. Si utilizas un protocolo binario, compara directamente los bytes decodificados. El juego de caracteres que deduzca el lector puede alterar el texto mostrado.

<a name="section-4"></a>

## Capacidad, corrección de errores y máscara

Si especificas `version`, el codificador usa exactamente esa versión. Omite el campo para permitir un símbolo más grande. La capacidad de corrección de errores aumenta de L a M, Q y H, lo que reduce el espacio disponible para datos. El codificador conserva el nivel solicitado aunque quepa uno superior. Si añades un logotipo, empieza por H y prueba la imagen final al tamaño previsto.

| Segmento único | L | M | Q | H |
| --- | ---: | ---: | ---: | ---: |
| Versión 1, bytes sin ECI | 17 | 14 | 11 | 7 |

En la versión 40-L, los máximos para un único segmento son 7089 dígitos, 4296 caracteres alfanuméricos QR, 2953 bytes sin ECI o 1817 caracteres del modo kanji QR. Las cabeceras de los segmentos adicionales y el indicador ECI ocupan espacio. La longitud de una cadena JavaScript por sí sola no permite predecir la versión.

La selección automática evalúa ocho máscaras y elige la de menor penalización. En caso de empate, gana el índice más bajo. Fijar la máscara resulta útil para reproducir una prueba. Cambiarla no aumenta la capacidad.

```js
import { encode } from 'qrcode-universal/core'

const bytes = new Uint8Array(15)
console.log(encode(bytes).version) // 2
console.log(encode(bytes, { version: 1, ecl: 'L' }).version) // 1
console.log(encode('hello1').mask, encode('hello2').mask) // 2 0
console.log(encode('hello1', { mask: 5 }).mask) // 5
```

<a name="section-5"></a>

## Leer la matriz y calcular sus dimensiones

El objeto `QRMatrix` está congelado y expone los valores efectivos de `version`, `ecl`, `mask`, `mode` y `size`. Cada lado mide `17 + 4 × version` módulos, entre 21 y 177, sin contar la zona de silencio. `get(x, y)` devuelve `true` si el módulo es oscuro. Desde la esquina superior izquierda, las columnas avanzan hacia la derecha y las filas hacia abajo. Ambas coordenadas deben ser enteros entre 0 y `size - 1`, ambos incluidos.

```js
import { encode, toSVG } from 'qrcode-universal'

const qr = encode('ORDER-042')
const row = Array.from({ length: qr.size }, (_, x) => qr.get(x, 0))
console.log(row[0], row[1]) // true true
const margin = 4
const size = (qr.size + 2 * margin) * 8
console.log(size) // 232
const svg = toSVG(qr, { size, margin })
```

Para obtener ocho píxeles por módulo, añade al menos cuatro módulos claros en cada borde antes de multiplicar por ocho. En la versión 1, cada lado mide `(21 + 8) × 8 = 232` píxeles. El renderizador centra la cuadrícula y aplica un factor de escala entero. El máximo por lado es de 4096 píxeles físicos. Aumentar las dimensiones en píxeles no cambia la capacidad de datos. Para transferir el contenido mediante JSON, envía los datos originales y las opciones y vuelve a codificarlos en el destino. JSON no conserva el método `get`.

<a name="section-6"></a>

## Optimizar texto mixto

`encodeOptimized` usa programación dinámica para minimizar la suma de los bits de datos, cabeceras de segmento e indicadores ECI. Compara segmentos numéricos, alfanuméricos, de bytes UTF-8 y, cuando están disponibles, de kanji. El ancho de los campos de recuento cambia en las versiones 10 y 27, por lo que evalúa por separado cada grupo de versiones aplicable.

```js
import { encode } from 'qrcode-universal/core'
import { encodeOptimized } from 'qrcode-universal/advanced'

const text = '01234567890x01234567890'
const plain = encode(text)
const compact = encodeOptimized(text)
console.log(plain.mode, plain.version) // byte 2
console.log(compact.mode, compact.version) // mixed 1
console.log(encodeOptimized('東京①～', { kanji: false }).mode) // byte
```

La `x` minúscula hace que el codificador estándar use un solo segmento de bytes. Dos segmentos numéricos a ambos lados de un segmento de un byte ocupan solo 122 bits y caben en la versión 1-M. Si hay varios segmentos de datos, `mode` vale `'mixed'`. Si hay uno solo, indica el modo utilizado. El indicador ECI 26 aparece una sola vez, antes del primer segmento de bytes con caracteres ajenos a ASCII.

Los lectores interpretan de distinta manera algunos caracteres de Shift_JIS. De forma predeterminada, `encodeOptimized` usa UTF-8 para las extensiones como `①` y los símbolos ambiguos como `～`. Usa `kanji: false` para excluir todos los segmentos de kanji. El codificador sigue optimizando los segmentos numéricos y alfanuméricos. UTF-8 puede requerir una versión superior.

<a name="section-7"></a>

## Forzar el modo kanji QR

`encodeKanji` almacena cada carácter admitido en 13 bits. Requiere que `TextDecoder('shift_jis')` funcione en la plataforma y que cada carácter tenga una correspondencia en los intervalos de dos bytes `0x8140–0x9FFC` o `0xE040–0xEBBF` del modo kanji QR. También admite algunos caracteres kana y signos de puntuación. Los caracteres ASCII, el katakana de ancho medio y los emojis quedan fuera de este modo.

```js
import { encodeKanji } from 'qrcode-universal/advanced'

const qr = encodeKanji('東京カタカナ', { ecl: 'Q' })
console.log(qr.mode, qr.version) // kanji 1
```

Si combinas varios sistemas de escritura o tu plataforma carece de soporte para Shift_JIS, usa `encodeOptimized`. Descarta los segmentos kanji que no estén disponibles y puede seguir codificando texto Unicode en UTF-8.

`encodeKanji` usa todas las correspondencias disponibles en la plataforma. Si el texto contiene extensiones o símbolos ambiguos, comprueba el resultado en los lectores de destino.

<a name="section-8"></a>

## Gestionar errores

La codificación lanza excepciones de forma síncrona. Al capturar un `QRError`, comprueba `error.code` para evitar depender del texto del mensaje.

| Error | Qué hacer |
| --- | --- |
| `INVALID_INPUT` | Comprueba si la entrada está vacía, si hay secuencias Unicode incorrectas, tipos incompatibles o caracteres fuera del repertorio kanji requerido. |
| `INVALID_OPTION` | Revisa los tipos, los intervalos, las mayúsculas y minúsculas, la compatibilidad del modo forzado y el soporte de Shift_JIS para `encodeKanji`. |
| `DATA_TOO_LONG` | Omite la versión fija si admites un símbolo más grande, prueba la segmentación optimizada o acorta los datos. |
| `RangeError` | Mantén las coordenadas de `get(x, y)` dentro de la matriz. Esta excepción es nativa de JavaScript. |

```js
import { encode, QRError } from 'qrcode-universal/core'

function preferVersionOne(value) {
  try {
    return encode(value, { version: 1, ecl: 'M' })
  } catch (error) {
    if (!(error instanceof QRError) || error.code !== 'DATA_TOO_LONG') throw error
    return encode(value, { ecl: 'M' })
  }
}

console.log(preferVersionOne(new Uint8Array(15)).version) // 2
```

El segundo intento conserva el nivel M y deja que se propaguen las demás excepciones. Si los datos superan la capacidad de la versión más grande con nivel M, la segunda llamada también falla.

---

[← Navegador y Node.js](recipes.md) · [Documentación](../README.es.md) · [Renderizado y estilos →](rendering.md)
