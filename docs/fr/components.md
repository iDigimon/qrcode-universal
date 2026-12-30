# Composants Vue et React

[Documentation](../README.fr.md) · [Démo](https://idigimon.github.io/qrcode-universal/?lang=fr)

[English](../en/components.md) · [简体中文](../zh-CN/components.md) · [繁體中文](../zh-TW/components.md) · [日本語](../ja/components.md) · **Français** · [Español](../es/components.md)

**Dans ce chapitre**

- [Installation et choix du point d’entrée](#section-1)
- [Enregistrement local avec Vue 2](#section-2)
- [Aperçu SVG avec Vue 3](#section-3)
- [Réutiliser une matrice avec React](#section-4)
- [Propriétés et types communs](#section-5)
- [Propriétés propres à Canvas](#section-6)
- [Partager une matrice et mettre à jour les données](#section-7)
- [Chargement des logos et erreurs asynchrones](#section-8)
- [Rendu côté serveur et hydratation](#section-9)
- [Accessibilité et dépannage](#section-10)

Pour afficher le code QR avant le chargement de JavaScript, utilisez `QRCodeSVG` avec un rendu côté serveur. Pour redessiner une image matricielle dans le navigateur à chaque changement de données ou de style, choisissez `QRCodeCanvas`. Les deux composants acceptent les mêmes données et options de style.

<a name="section-1"></a>

## Installation et choix du point d’entrée

Installez le paquet dans une application qui utilise déjà l’un des frameworks suivants.

```sh
pnpm add qrcode-universal
```

| Framework | Version de la dépendance paire | Chemin d’importation |
| --- | --- | --- |
| Vue 2 | `^2.7.16` | `qrcode-universal/vue2` |
| Vue 3 | `^3.2.0` | `qrcode-universal/vue3` / `qrcode-universal/vue` |
| React | `^18.0.0` / `^19.0.0` | `qrcode-universal/react` |

Les deux composants sont des exports nommés. Vue et React sont des dépendances paires facultatives. Le point d’entrée principal ne charge aucun framework. Pour Vue 2, utilisez `/vue2`. Les deux chemins de Vue 3 désignent le même module. Les exemples React pour le Web nécessitent aussi une version de `react-dom` compatible avec celle de React.

<a name="section-2"></a>

## Enregistrement local avec Vue 2

Dans un composant monofichier Vue 2.7.16, enregistrez le composant importé dans `components`. Utilisez `:size` pour transmettre un nombre. Avec `size="296"`, vous transmettez une chaîne de caractères.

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

## Aperçu SVG avec Vue 3

Pour les exemples Vue 3 et React, mettez une petite image à disposition à l’adresse `/mark.svg` de votre site. Dans les modèles Vue, écrivez `:id-prefix`, `:pixel-ratio` et `:path2-d` pour les propriétés JavaScript correspondantes. Si vous utilisez plusieurs instances de cet exemple sur une page, attribuez un préfixe différent à chacune.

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

## Réutiliser une matrice avec React

Enregistrez ce code dans `Ticket.jsx` dans un projet configuré pour JSX. `useId()` fournit le préfixe SVG. Grâce à `useMemo`, la matrice reste la même lorsque le logo change. Si votre framework utilise les composants serveur de React, créez la matrice dans le composant client.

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

## Propriétés et types communs

Chaque point d’entrée de framework exporte `QRCodeSVGProps` et `QRCodeCanvasProps`. Importez ces types depuis le même chemin que les composants, et les types de données communs depuis la racine du paquet.

```ts
import type { QRCodeSVGProps, QRCodeCanvasProps } from 'qrcode-universal/react'
import type { QRMatrix, Gradient, LogoOptions, LogoPixels, QRError } from 'qrcode-universal'
```

| Propriété | Type | Comportement |
| --- | --- | --- |
| `value` | `string`, `Uint8Array`, `QRMatrix` | Obligatoire. Chaîne non vide, tableau d’octets non vide ou matrice précalculée. |
| `ecl` | `Ecl` | `L`, `M` (par défaut), `Q` ou `H`. Pour un logo, commencez par `H`. |
| `version` | `number` | Entier de 1 à 40. Omettez cette propriété pour choisir la plus petite version capable de contenir les données. |
| `mode` | `'auto'`, `Mode` | `auto` (par défaut), `numeric`, `alphanumeric` ou `byte`. Pour les tableaux d’octets, utilisez `auto` ou `byte`. |
| `mask` | `'auto'`, `Mask` | `auto` (par défaut) compare tous les masques. Un entier de 0 à 7 impose un masque. |
| `size` | `number` | Longueur du côté en pixels CSS, zone de silence comprise. Entier de 1 à 4096, par défaut 256. |
| `margin` | `number` | Largeur de la zone de silence de chaque côté en modules entiers. La valeur minimale et la valeur par défaut sont de 4 modules. |
| `dark`, `light` | `Color` | Couleurs RVB à six chiffres hexadécimaux, par défaut `#000000` et `#ffffff`. `light` accepte aussi `transparent`. |
| `gradient` | `Gradient` | Remplace la couleur de premier plan. Réglez `type` sur `linear` ou `radial` et indiquez `startColor` et `endColor`. |
| `logo` | `LogoOptions<LogoPixels \| string>` | Image et paramètres de positionnement facultatifs, détaillés dans la section sur les logos. |
| `idPrefix` | `string` | Préfixe stable et unique dans la page pour les références SVG. Obligatoire pour les dégradés et les découpes arrondies en SVG, y compris dans un aperçu Canvas. |
| `label` | `string` | Nom accessible. Si la propriété est omise ou vide, la valeur est `QR code`. |

<a name="section-6"></a>

## Propriétés propres à Canvas

| Propriété | Type | Comportement |
| --- | --- | --- |
| `ssr` | `'placeholder' \| 'svg'` | `placeholder` (par défaut) réserve l’espace. `svg` affiche un aperçu lisible au scanner jusqu’au premier dessin. |
| `pixelRatio` | `number` | Nombre fini strictement positif. Par défaut, le composant lit le rapport de pixels de l’appareil au moment du dessin, ou utilise 1 à défaut. |
| `path2D` | `'auto' \| 'off' \| (() => RectPath)` | `auto` (par défaut) détecte Path2D. `off` dessine des rectangles pour les suites de modules. Une fonction de création doit renvoyer à chaque appel un nouveau tracé compatible doté de `rect(x, y, width, height)`. |

La largeur en pixels de la surface de dessin est `Math.round(size * pixelRatio)`. Elle doit permettre de placer `qr.size + 2 * margin` modules sans dépasser 4096 pixels. Avec une largeur de 296 pixels CSS et un rapport de 2, l’image fait 592 pixels de large. Conservez la même référence à la fonction de création des tracés pour réutiliser la géométrie lorsque seules les couleurs changent.

<a name="section-7"></a>

## Partager une matrice et mettre à jour les données

Vous pouvez transmettre une même `QRMatrix` à plusieurs composants et fonctions de rendu. Avec une matrice, omettez `version`, `ecl`, `mode` et `mask`. Leur présence déclenche `INVALID_OPTION`, même si les valeurs correspondent à la matrice. Pour combiner plusieurs modes ou utiliser le mode Kanji, encodez d’abord les données avec `/advanced`.

```js
import { encodeOptimized } from 'qrcode-universal/advanced'
import { toPNG } from 'qrcode-universal/png'

const qr = encodeOptimized('01234567890x01234567890', { ecl: 'H' })
const png = await toPNG(qr, { size: 592 })
```

Liez `qr` avec `:value="qr"` dans Vue ou `value={qr}` en JSX. Recalculez la matrice lorsque les données ou les options d’encodage changent. Lors des mises à jour, remplacez les tableaux d’octets et les objets de style imbriqués par de nouveaux objets. Avec une propriété calculée de Vue ou `useMemo` de React, vous évitez de réencoder les données pour un simple changement de couleur.

<a name="section-8"></a>

## Chargement des logos et erreurs asynchrones

`logo.src` accepte un chemin relatif, une URL HTTPS ou des pixels décodés de type `LogoPixels`. Les dimensions `width` et `height` de l’image source vont de 1 à 4096 pixels. Le champ `data` contient les lignes RGBA8 contiguës à alpha non prémultiplié dans un `Uint8Array` ou un `Uint8ClampedArray`. Les options de placement ci-dessous s’expriment en modules du code QR.

- `width` et `height` sont des entiers positifs. Si vous indiquez une seule dimension, elle s’applique aux deux côtés. Par défaut, le composant choisit un carré selon la taille du code. `x` et `y` situent le coin supérieur gauche dans la matrice. Le logo est centré par défaut.
- `excavate` vaut `true` par défaut. Cette option ajoute un fond avec une marge intérieure `padding` de 1 de chaque côté. `borderRadius` vaut 0 par défaut et ne peut dépasser la moitié du côté le plus court.
- `crossOrigin` accepte `anonymous` ou `use-credentials`. Canvas utilise `anonymous` par défaut. Pour une image d’une autre origine, le serveur doit autoriser la lecture des pixels par votre site.

`QRCodeSVG` intègre les pixels sous forme de PNG. Pour une URL, il produit un élément `<image>` même en SSR et revérifie l’URL initiale au montage pour détecter les échecs antérieurs à l’hydratation. En cas d’échec, il retire le logo, son fond et son tracé de découpe. Changez `src` ou `crossOrigin` pour réessayer.

Canvas dessine le code complet pendant le chargement. Si `src` et `crossOrigin` restent identiques, il réutilise la requête en cours ou les pixels décodés et applique le dernier style. En cas d’échec, le code reste visible et un changement de style ne relance pas la requête. Pour réessayer, modifiez l’URL ou le mode CORS, retirez puis rétablissez le logo ou remontez le composant. Un changement d’URL ou le démontage annule la requête en cours.

Utilisez `@logo-error="handleError"` dans les modèles Vue ou `onLogoError={handleError}` dans React et en TSX avec Vue 3. Le gestionnaire reçoit une `QRError`, généralement de code `LOGO_LOAD_FAILED`. Les erreurs de validation synchrones suivent le mécanisme habituel du framework. En cas de `LOGO_OVERLAP`, déplacez, réduisez ou supprimez le logo et son fond pour dégager les motifs réservés.

<a name="section-9"></a>

## Rendu côté serveur et hydratation

`QRCodeSVG` crée des éléments SVG natifs sur le serveur. Par défaut, Canvas produit une surface vide aux dimensions demandées et diffère l’encodage jusqu’au montage. Si le parent précalcule la matrice, il effectue tout de même ce travail. Avec `ssr="svg"`, un conteneur regroupe au départ un SVG visible et un canevas masqué. Le premier dessin côté client remplace l’aperçu, même si le logo est encore en cours de chargement.

Utilisez les mêmes données, dimensions, options, identifiants et le même ordre de composants sur le serveur et au premier rendu côté client. Évitez les horodatages et préfixes aléatoires. Transmettez des données sérialisables et recréez la matrice localement, car JSON ne conserve pas la méthode `QRMatrix.get`. Pour l’exemple React, placez ce code dans le point d’entrée du serveur.

```jsx
import React from 'react'
import { renderToString } from 'react-dom/server'
import Ticket from './Ticket.jsx'

const html = renderToString(<Ticket />, { identifierPrefix: 'event-' })
// Insert html into <div id="ticket"></div> in the server response.
```

Hydratez ce même élément dans le point d’entrée du navigateur. Sur une page avec plusieurs racines React, attribuez à chacune un `identifierPrefix` distinct et conservez sa valeur côté serveur et côté client.

```jsx
import React from 'react'
import { hydrateRoot } from 'react-dom/client'
import Ticket from './Ticket.jsx'

hydrateRoot(document.getElementById('ticket'), <Ticket />, {
  identifierPrefix: 'event-',
})
```

Avec Vue 3, appelez `createSSRApp` des deux côtés, `renderToString` sur le serveur et `app.mount(host)` sur le client. Avec Vue 2, utilisez la même version de `vue-server-renderer` que de Vue et montez l’application sur l’élément racine rendu par le serveur. Fournissez un `idPrefix` stable depuis le parent, par exemple en combinant l’identifiant d’un article et son emplacement sur la page.

<a name="section-10"></a>

## Accessibilité et dépannage

- L’image possède `role="img"` et un attribut `aria-label`. Décrivez l’action dans `label` et proposez un lien textuel ou une action équivalente. Évitez les données confidentielles dans le libellé. Toute personne capable de scanner le code peut lire son contenu.
- `SVG_ID_REQUIRED` indique qu’un dégradé ou une découpe n’a pas de préfixe valide. Des préfixes identiques peuvent amener plusieurs images à référencer la même définition SVG.
- Pour `INVALID_SIZE`, vérifiez la marge, la taille de la matrice et le rapport de pixels. Pour `DATA_TOO_LONG`, raccourcissez les données ou laissez le composant choisir la version. Testez les couleurs et le logo définitifs avec un lecteur réel.

---

[← Rendu et styles](rendering.md) · [Documentation](../README.fr.md) · [Web Workers →](workers.md)
