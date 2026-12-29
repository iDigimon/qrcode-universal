# Errores y resolución de problemas

[Documentación](../README.es.md) · [Demo](https://idigimon.github.io/qrcode-universal/?lang=es)

[English](../en/troubleshooting.md) · [简体中文](../zh-CN/troubleshooting.md) · [繁體中文](../zh-TW/troubleshooting.md) · [日本語](../ja/troubleshooting.md) · [Français](../fr/troubleshooting.md) · **Español**

**En este capítulo**

- [Cuándo capturar los errores](#section-1)
- [Códigos de error](#section-2)
- [Resolver una superposición del logotipo](#section-3)
- [La imagen se ve pero no se puede escanear](#section-4)
- [Problemas de integración](#section-5)

<a name="section-1"></a>

## Cuándo capturar los errores

- `encode`, `encodeOptimized`, `encodeKanji`, `toSVG`, `getSVGParts`, `drawCanvas` y `createQRWorker` pueden lanzar excepciones síncronas.
- Para `toPNG`, `loadLogo` y `client.generate`, usa `await` dentro de `try`. Para `toPNGStream`, incluye todo el bucle `for await` o la llamada `await pipeline(...)`. La validación comienza en la primera lectura.
- Comprueba `QRError.code`. El texto del mensaje puede cambiar. El tipo `QRErrorCode` de TypeScript reúne los nueve códigos siguientes. Propaga los errores inesperados.

<a name="section-2"></a>

## Códigos de error

| `code` | Diagnóstico y solución |
| --- | --- |
| `INVALID_INPUT` | Comprueba si hay datos vacíos, sustitutos UTF-16 aislados, vistas de bytes incompatibles o una matriz inválida. Codifica un texto no vacío o un `Uint8Array` y renderiza la matriz original. |
| `INVALID_OPTION` | Revisa los tipos, el modo forzado, los colores, la URL del logotipo y la longitud de los píxeles. Añade las opciones de una en una desde los valores predeterminados. |
| `DATA_TOO_LONG` | Quita la `version` fija. Para texto, prueba `encodeOptimized`. Acorta el contenido o ajusta el nivel de corrección. Ampliar la imagen no aumenta la capacidad. |
| `INVALID_SIZE` | Con el margen predeterminado necesitas al menos `qr.size + 8` píxeles. Tanto el tamaño solicitado como el del búfer Canvas redondeado deben ser de 4096 o menos. |
| `CANVAS_UNAVAILABLE` | Comprueba `getContext('2d')` y los métodos disponibles. Un lienzo transferido puede quedar inutilizable. Prueba otro lienzo, SVG o PNG. |
| `PNG_ENCODE_FAILED` | Descarta los bytes incompletos. Prueba una vez con `compression: 'store'` para evitar la compresión nativa. Revisa la memoria si la imagen es grande. |
| `LOGO_LOAD_FAILED` | Comprueba la URL, CORS, la cancelación y el entorno del navegador. En el servidor usa píxeles decodificados. En componentes escucha `logo-error` u `onLogoError`. |
| `LOGO_OVERLAP` | El logotipo o su fondo sobresale o toca un módulo reservado. Muévelo, redúcelo o quítalo. Aumentar la corrección no desactiva esta comprobación. |
| `SVG_ID_REQUIRED` | Para un degradado o un recorte redondeado, define un `idPrefix` estable que no esté en blanco. Usa un prefijo distinto para cada SVG del documento. |

<a name="section-3"></a>

## Resolver una superposición del logotipo

La versión 7 tiene un patrón de alineación en el centro. Este ejemplo provoca la superposición a propósito y vuelve a intentarlo sin logotipo. Conserva los datos, la versión y el nivel de corrección.

```js
import { encode, QRError, toPNG } from 'qrcode-universal'

const qr = encode('TICKET-42', { version: 7, ecl: 'H' })
const src = { width: 1, height: 1, data: Uint8Array.of(24, 60, 52, 255) }
const size = (qr.size + 8) * 8
let png
try {
  png = await toPNG(qr, { size, logo: { src, width: 3 } })
} catch (error) {
  if (!(error instanceof QRError) || error.code !== 'LOGO_OVERLAP') throw error
  png = await toPNG(qr, { size })
}
console.log(png.byteLength)
```

<a name="section-4"></a>

## La imagen se ve pero no se puede escanear

1. Crea un PNG negro sobre blanco sin logotipo con `size: (qr.size + 8) * 8` y el margen predeterminado. Escanea el original antes de cambiar su tamaño.
2. Compara el resultado exacto con la entrada. Revisa los ceros iniciales, espacios, caracteres Unicode y saltos de línea. Para datos binarios, compara cada byte con un lector que devuelva los bytes originales.
3. Recupera los estilos uno a uno. Comprueba el contraste de la parte más clara del degradado sobre el fondo real, incluso bajo los píxeles transparentes. Conserva los cuatro márgenes al recortar o imprimir.
4. Prueba el resultado al tamaño real de visualización o impresión con los dispositivos y la iluminación previstos. Decodificar el archivo no garantiza que una cámara lea la etiqueta impresa.

<a name="section-5"></a>

## Problemas de integración

**`ERR_PACKAGE_PATH_NOT_EXPORTED`** · Usa rutas públicas como `qrcode-universal/png`. Copia el archivo IIFE para un script clásico. La ruta `qrcode-universal/dist/...` no forma parte de las exportaciones públicas.

**`RangeError`** · Comprueba dónde surge. `qr.get(x, y)` requiere enteros entre 0 y `qr.size - 1`. Si la cola de workers está llena, espera a que quede una plaza. El cierre de workers y los errores del sistema de archivos también tienen sus propios tipos de error.

**SSR** · Es normal que el Canvas esté vacío antes del montaje. Usa `ssr="svg"` para mostrar una vista previa inicial. Envía datos serializables desde el servidor. JSON pierde el método `get` de la matriz. Mantén los identificadores estables y reutiliza la matriz al cambiar solo el color.

---

[← Web Workers](workers.md) · [Documentación](../README.es.md)
