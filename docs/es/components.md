# Componentes para Vue y React

[Documentación](../README.es.md) · [Demo](https://idigimon.github.io/qrcode-universal/?lang=es)

[English](../en/components.md) · [简体中文](../zh-CN/components.md) · [繁體中文](../zh-TW/components.md) · [日本語](../ja/components.md) · [Français](../fr/components.md) · **Español**

**En este capítulo**

- [Instalación y elección del punto de entrada](#section-1)
- [Registro local en Vue 2](#section-2)
- [Vista previa en SVG con Vue 3](#section-3)
- [Reutilizar una matriz en React](#section-4)
- [Propiedades y tipos comunes](#section-5)
- [Propiedades exclusivas de Canvas](#section-6)
- [Compartir una matriz y actualizar los datos](#section-7)
- [Carga de logotipos y errores asíncronos](#section-8)
- [Renderizado en el servidor e hidratación](#section-9)
- [Accesibilidad y resolución de problemas](#section-10)

Para mostrar un código QR antes de que se cargue JavaScript, usa `QRCodeSVG` con renderizado en el servidor. Elige `QRCodeCanvas` para que el navegador vuelva a dibujar un mapa de bits cuando cambien los datos o el estilo. Ambos componentes admiten los mismos datos y opciones de estilo.

<a name="section-1"></a>

## Instalación y elección del punto de entrada

Instala el paquete en una aplicación que ya utilice uno de los siguientes frameworks.

```sh
pnpm add qrcode-universal
```

| Framework | Versión de la dependencia del proyecto | Ruta de importación |
| --- | --- | --- |
| Vue 2 | `^2.7.16` | `qrcode-universal/vue2` |
| Vue 3 | `^3.2.0` | `qrcode-universal/vue3` / `qrcode-universal/vue` |
| React | `^18.0.0` / `^19.0.0` | `qrcode-universal/react` |

Ambos componentes se exportan por nombre. Vue y React son dependencias opcionales del proyecto anfitrión (`peerDependencies`). El punto de entrada principal no carga ninguno de los dos frameworks. Para Vue 2 usa `/vue2`. Las dos rutas de Vue 3 apuntan al mismo módulo. Los ejemplos web de React también requieren una versión de `react-dom` que coincida con la de React.

<a name="section-2"></a>

## Registro local en Vue 2

En un componente de archivo único de Vue 2.7.16, registra el componente importado en `components`. Para pasar un número, usa `:size`. Si escribes `size="296"`, pasarás una cadena.

```vue
<template>
  <section>
    <QRCodeSVG :value="url" :size="296" ecl="H" label="Event registration" />
    <a :href="url">Register for the event</a>
  </section>
</template>

<script>
import { QRCodeSVG } from 'qrcode-universal/vue2'

export default {
  components: { QRCodeSVG },
  props: { url: { type: String, default: 'https://example.org/' } },
}
</script>
```

<a name="section-3"></a>

## Vista previa en SVG con Vue 3

Para los ejemplos de Vue 3 y React, sirve una imagen pequeña en la ruta `/mark.svg` de tu sitio. En las plantillas de Vue, escribe `:id-prefix`, `:pixel-ratio` y `:path2-d` para las propiedades de JavaScript correspondientes. Si usas este ejemplo varias veces en una página, asigna un prefijo distinto a cada instancia.

```vue
<script setup>
import { ref } from 'vue'
import { QRCodeCanvas } from 'qrcode-universal/vue3'

defineProps({ idPrefix: { type: String, default: 'checkout-qr' } })
const logo = ref({ src: '/mark.svg', width: 3, borderRadius: 1 })
const gradient = { type: 'linear', startColor: '#153057', endColor: '#005948' }
</script>

<template>
  <QRCodeCanvas
    value="https://example.org/" ecl="H" :size="296" ssr="svg"
    :id-prefix="idPrefix" :gradient="gradient" :logo="logo"
    label="Open checkout" @logo-error="logo = undefined"
  />
</template>
```

<a name="section-4"></a>

## Reutilizar una matriz en React

Guarda este código en `Ticket.jsx` en un proyecto con soporte para JSX. `useId()` proporciona el prefijo del SVG y `useMemo` permite conservar la matriz cuando cambia el logotipo. Si el framework utiliza componentes de servidor de React, crea la matriz dentro del componente de cliente.

```jsx
'use client'

import React, { useId, useMemo, useState } from 'react'
import { encode } from 'qrcode-universal'
import { QRCodeCanvas } from 'qrcode-universal/react'

export default function Ticket({ url = 'https://example.org/' }) {
  const id = useId()
  const qr = useMemo(() => encode(url, { ecl: 'H' }), [url])
  const [logo, setLogo] = useState({ src: '/mark.svg', width: 3, borderRadius: 1 })

  return (
    <QRCodeCanvas
      value={qr} size={296} ssr="svg" idPrefix={id}
      logo={logo} label="Open ticket" onLogoError={() => setLogo(undefined)}
    />
  )
}
```

<a name="section-5"></a>

## Propiedades y tipos comunes

Cada punto de entrada de framework exporta `QRCodeSVGProps` y `QRCodeCanvasProps`. Importa estos tipos desde la misma ruta que los componentes y los tipos de datos comunes desde la raíz del paquete.

```ts
import type { QRCodeSVGProps, QRCodeCanvasProps } from 'qrcode-universal/react'
import type { QRMatrix, Gradient, LogoOptions, LogoPixels, QRError } from 'qrcode-universal'
```

| Propiedad | Tipo | Comportamiento |
| --- | --- | --- |
| `value` | `string`, `Uint8Array`, `QRMatrix` | Obligatoria. Una cadena no vacía, un arreglo de bytes no vacío o una matriz precalculada. |
| `ecl` | `Ecl` | `L`, `M` (por defecto), `Q` o `H`. Si usas un logotipo, empieza con `H`. |
| `version` | `number` | Entero del 1 al 40. Omite la propiedad para elegir la versión más pequeña en la que quepan los datos. |
| `mode` | `'auto'`, `Mode` | `auto` (por defecto), `numeric`, `alphanumeric` o `byte`. Los arreglos de bytes requieren `auto` o `byte`. |
| `mask` | `'auto'`, `Mask` | `auto` (por defecto) compara todas las máscaras. Un entero del 0 al 7 fija una máscara. |
| `size` | `number` | Longitud del lado en píxeles CSS, incluida la zona de silencio. Entero del 1 al 4096, con un valor predeterminado de 256. |
| `margin` | `number` | Ancho de la zona de silencio por lado, en módulos enteros. El valor mínimo y el predeterminado son 4. |
| `dark`, `light` | `Color` | Colores RGB de seis dígitos hexadecimales. Los valores predeterminados son `#000000` y `#ffffff`. `light` también acepta `transparent`. |
| `gradient` | `Gradient` | Sustituye el color de primer plano. Establece `type` en `linear` o `radial` y proporciona `startColor` y `endColor`. |
| `logo` | `LogoOptions<LogoPixels \| string>` | Imagen y opciones de colocación opcionales. Consulta la sección sobre logotipos. |
| `idPrefix` | `string` | Prefijo estable y único en la página para las referencias SVG. Es obligatorio para degradados o recortes redondeados en SVG, incluida la vista previa de Canvas. |
| `label` | `string` | Nombre accesible. Si se omite o se deja vacío, se usa `QR code`. |

<a name="section-6"></a>

## Propiedades exclusivas de Canvas

| Propiedad | Tipo | Comportamiento |
| --- | --- | --- |
| `ssr` | `'placeholder' \| 'svg'` | `placeholder` (por defecto) reserva espacio. `svg` muestra una vista previa que se puede escanear hasta que se completa el primer dibujo. |
| `pixelRatio` | `number` | Número finito positivo. Al dibujar se usa por defecto la relación de píxeles del dispositivo que indica el navegador, o 1 si no está disponible. |
| `path2D` | `'auto' \| 'off' \| (() => RectPath)` | `auto` (por defecto) detecta Path2D. `off` dibuja rectángulos para los grupos de módulos consecutivos. Si pasas una función de creación, debe devolver un trazado compatible nuevo con `rect(x, y, width, height)` en cada llamada. |

El ancho del mapa de bits es `Math.round(size * pixelRatio)`. Debe tener espacio para `qr.size + 2 * margin` módulos y no superar los 4096 píxeles. Un componente de 296 píxeles CSS con una relación de 2 genera un mapa de bits de 592 píxeles de ancho. Mantén la misma referencia a la función de creación de trazados para reutilizar la geometría cuando solo cambien los colores.

<a name="section-7"></a>

## Compartir una matriz y actualizar los datos

Puedes pasar una misma `QRMatrix` a distintos componentes y funciones de renderizado. Si pasas una matriz, omite `version`, `ecl`, `mode` y `mask`. Incluir estas opciones provoca `INVALID_OPTION` aunque coincidan con la matriz. Para combinar modos o usar el modo Kanji, codifica primero con `/advanced`.

```js
import { encodeOptimized } from 'qrcode-universal/advanced'
import { toPNG } from 'qrcode-universal/png'

const qr = encodeOptimized('01234567890x01234567890', { ecl: 'H' })
const png = await toPNG(qr, { size: 592 })
```

Vincula `qr` con `:value="qr"` en Vue o `value={qr}` en JSX. Vuelve a calcular la matriz cuando cambien los datos o las opciones de codificación. Al actualizar los arreglos de bytes o los objetos de estilo anidados, sustitúyelos por otros nuevos. Usa una propiedad calculada de Vue o `useMemo` de React para evitar volver a codificar los datos al cambiar solo el color.

<a name="section-8"></a>

## Carga de logotipos y errores asíncronos

`logo.src` admite una ruta relativa, una URL HTTPS o píxeles decodificados de tipo `LogoPixels`. Las dimensiones `width` y `height` de la imagen original van de 1 a 4096 píxeles. El campo `data` contiene filas contiguas de píxeles RGBA8 con alfa sin premultiplicar en un `Uint8Array` o `Uint8ClampedArray`. Las siguientes opciones de colocación se miden en módulos del código QR.

- `width` y `height` son enteros positivos. Si indicas una sola dimensión, se aplica a ambos lados. Por defecto, el componente elige un cuadrado según el tamaño del código. `x` e `y` indican la posición de la esquina superior izquierda dentro de la matriz. El logotipo se centra por defecto.
- `excavate` vale `true` por defecto. Añade un fondo con un margen interior `padding` de 1 por cada lado. `borderRadius` vale 0 por defecto y no puede superar la mitad del lado más corto.
- `crossOrigin` admite `anonymous` o `use-credentials`. Canvas usa `anonymous` por defecto. Para leer los píxeles de una imagen de otro origen, el servidor que la aloja debe permitir ese acceso.

`QRCodeSVG` incrusta los píxeles como PNG. Si recibe una URL, genera un elemento `<image>` incluso en SSR y vuelve a comprobar la URL inicial al montarse para detectar fallos anteriores a la hidratación. En caso de error, retira el logotipo, el fondo y el trazado de recorte. Cambia `src` o `crossOrigin` para volver a intentarlo.

Canvas dibuja el código completo mientras se carga la imagen. Si `src` y `crossOrigin` no cambian, reutiliza la solicitud en curso o los píxeles decodificados y aplica el estilo más reciente. Si la carga falla, el código sigue visible y cambiar el estilo no repite la solicitud. Para reintentar, cambia la URL o el modo CORS, quita y vuelve a añadir el logotipo o monta de nuevo el componente. Cambiar la URL o desmontar el componente cancela la solicitud pendiente.

Usa `@logo-error="handleError"` en las plantillas de Vue u `onLogoError={handleError}` en React y en TSX con Vue 3. El controlador recibe un `QRError`, normalmente con el código `LOGO_LOAD_FAILED`. Los errores de validación síncronos siguen el mecanismo habitual del framework. En caso de `LOGO_OVERLAP`, mueve, reduce o elimina el logotipo y su fondo para dejar libres los patrones reservados.

<a name="section-9"></a>

## Renderizado en el servidor e hidratación

`QRCodeSVG` genera elementos SVG nativos en el servidor. Por defecto, Canvas genera un lienzo vacío con el tamaño solicitado y aplaza la codificación hasta el montaje. Si el componente padre precalcula la matriz, sigue asumiendo ese coste. Con `ssr="svg"`, el contenedor muestra inicialmente un SVG y mantiene oculto el lienzo. El primer dibujo en el cliente sustituye la vista previa, aunque el logotipo todavía se esté cargando.

Usa los mismos datos, dimensiones, opciones, identificadores y orden de componentes en el servidor y en el primer renderizado del cliente. Evita las marcas de tiempo y los prefijos aleatorios. Transmite datos serializables y reconstruye la matriz en cada entorno porque JSON no conserva el método `QRMatrix.get`. Para el ejemplo de React, incluye este código en el punto de entrada del servidor.

```jsx
import React from 'react'
import { renderToString } from 'react-dom/server'
import Ticket from './Ticket.jsx'

const html = renderToString(<Ticket />, { identifierPrefix: 'event-' })
// Insert html into <div id="ticket"></div> in the server response.
```

Hidrata el mismo elemento en el punto de entrada del navegador. Si la página tiene varias raíces de React, usa un `identifierPrefix` distinto para cada una y conserva el valor de cada prefijo en el servidor y en el cliente.

```jsx
import React from 'react'
import { hydrateRoot } from 'react-dom/client'
import Ticket from './Ticket.jsx'

hydrateRoot(document.getElementById('ticket'), <Ticket />, {
  identifierPrefix: 'event-',
})
```

En Vue 3, llama a `createSSRApp` en ambos entornos, a `renderToString` en el servidor y a `app.mount(host)` en el cliente. En Vue 2, usa la misma versión de `vue-server-renderer` que de Vue y monta la aplicación sobre el elemento raíz generado por el servidor. Pasa un `idPrefix` estable desde el componente padre, por ejemplo, el identificador del elemento combinado con su ubicación en la página.

<a name="section-10"></a>

## Accesibilidad y resolución de problemas

- La imagen incluye `role="img"` y `aria-label`. Describe la acción en `label` y proporciona un enlace de texto o una acción equivalente. Evita los datos confidenciales en la etiqueta. Cualquier persona que escanee la imagen podrá leer su contenido.
- `SVG_ID_REQUIRED` indica que falta un prefijo válido para un degradado o un recorte. Si repites los prefijos, imágenes distintas podrían usar la misma definición SVG.
- Ante `INVALID_SIZE`, comprueba el margen, el tamaño de la matriz y la relación de píxeles del dispositivo. Ante `DATA_TOO_LONG`, acorta los datos o deja que el componente elija la versión. Prueba los colores y el logotipo definitivos con un lector real.

---

[← Renderizado y estilos](rendering.md) · [Documentación](../README.es.md) · [Web Workers →](workers.md)
