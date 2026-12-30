# qrcode-universal · Guide d’utilisation

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · **Français** · [Español](README.es.md)

`qrcode-universal` génère des codes QR dans le navigateur et sous Node.js. Encodez vos données une seule fois, puis utilisez la même matrice pour produire un SVG ou un PNG, dessiner sur un Canvas ou alimenter un composant Vue 2, Vue 3 ou React. La bibliothèque prend en charge le texte UTF-8, les données binaires, les 40 versions du modèle 2, les quatre niveaux de correction d’erreurs et les huit masques. Le point d’entrée JavaScript natif ne requiert aucune dépendance tierce à l’exécution.

La [page d’accueil](https://idigimon.github.io/qrcode-universal/) suit les préférences linguistiques du navigateur. Si aucune langue proposée ne correspond, elle s’affiche en anglais. Le navigateur mémorise votre sélection. Choisissez **Auto** pour revenir à la détection automatique.

[Démo](https://idigimon.github.io/qrcode-universal/?lang=fr)

| Objectif | Guide |
| --- | --- |
| Créer un billet, utiliser une balise script ou TypeScript | [Navigateur et Node.js](fr/recipes.md) |
| Choisir le mode, vérifier la capacité et lire les modules | [Encodage et matrice](fr/encoding.md) |
| Régler la taille, les flux PNG, les dégradés, le logo et Path2D | [Rendu et styles](fr/rendering.md) |
| Intégrer Vue 2, Vue 3 ou React et hydrater un aperçu SSR | [Composants et SSR](fr/components.md) |
| Générer des lots, limiter la file et annuler les tâches | [Web Workers](fr/workers.md) |
| Corriger les erreurs et les problèmes de lecture | [Erreurs et dépannage](fr/troubleshooting.md) |

Le paquet fonctionne avec **Node.js 16.0.0 ou version ultérieure**, en ESM et en CommonJS. Sous Node.js 16, l’encodeur PNG utilise automatiquement des blocs non compressés en JavaScript pur. Les fichiers peuvent donc être plus volumineux qu’avec la compression native.

## Installation

```sh
pnpm add qrcode-universal
```

## Exécuter les exemples à partir des sources

Pour le développement, nous recommandons Node.js 24 et pnpm 12. Le champ `packageManager` et le fichier `pnpm-lock.yaml` du dépôt fixent les versions des outils et des dépendances.

```sh
pnpm install --frozen-lockfile
pnpm example:browser
```

Ouvrez l’adresse affichée par Vite pour essayer les dégradés, ajouter un logo, régler la correction d’erreurs, comparer les trois aperçus et télécharger les images.

Activez le logo central pour indiquer un chemin relatif ou une URL HTTPS. Réglez sa largeur, sa hauteur, le rayon des coins et la marge interne en modules du code QR. Masquer le fond du logo désactive aussi la marge interne. Le mode CORS par défaut est `anonymous`. Si l’image provient d’une autre origine, son serveur doit autoriser la requête via CORS.

Exécutez `pnpm example:node` pour générer dans `examples/output/` un SVG et deux PNG, dont l’un est écrit en flux. Pour essayer le paquet localement avant sa publication, créez l’archive avec `pnpm pack`, puis installez-la dans un autre projet avec `pnpm add /path/to/qrcode-universal-0.2.0.tgz`.

## Une matrice, trois formats de sortie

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

Sous Node.js, vous pouvez écrire directement le fichier sans DOM ni bibliothèque graphique native.

```js
import { writeFile } from 'node:fs/promises'
import { encode } from 'qrcode-universal/core'
import { toPNG } from 'qrcode-universal/png'

const matrix = encode('Bonjour le monde ! 🚀')
await writeFile('hello.png', await toPNG(matrix))
```

En CommonJS, utilisez `const { encode, toSVG } = require('qrcode-universal')`. Sans outil de compilation, copiez `dist/qrcode-universal.iife.js` du paquet dans le répertoire de votre page, chargez le fichier avec `<script src="./qrcode-universal.iife.js"></script>` et accédez à la variable globale `QRCodeUniversal`.

## Chemins d’importation

Tous les points d’entrée appartiennent au même paquet et prennent en charge ESM, CommonJS et TypeScript. Le point d’entrée principal ne charge aucun framework. Installez uniquement la version de Vue ou de React utilisée par votre application.

| Chemin | Principaux exports |
| --- | --- |
| `qrcode-universal` | `encode`, `toSVG`, `toPNG`, `drawCanvas`, `checkLogoPlacement`, `LogoPlacementOptions`, `QRError` et types publics |
| `qrcode-universal/core` | `encode`, `QRError` et types d’encodage |
| `qrcode-universal/advanced` | `encodeOptimized` pour combiner automatiquement les modes par segment, `encodeKanji` pour imposer le mode Kanji du code QR |
| `qrcode-universal/svg` | `toSVG`, `getSVGParts` |
| `qrcode-universal/png` | `toPNG`, `toPNGStream` |
| `qrcode-universal/canvas` | `drawCanvas` |
| `qrcode-universal/browser` | `loadLogo` |
| `qrcode-universal/worker` | `createQRWorker`, `installQRWorker` |
| `qrcode-universal/vue2` | `QRCodeSVG` et `QRCodeCanvas` pour Vue 2.7.16 |
| `qrcode-universal/vue3`, `qrcode-universal/vue` | Les mêmes composants pour Vue 3.2 et versions ultérieures. Les deux chemins désignent le même module. |
| `qrcode-universal/react` | Les mêmes composants pour React 18 et 19 |

### Composants

```vue
<script setup>
import { QRCodeSVG } from 'qrcode-universal/vue3'
</script>

<template>
  <QRCodeSVG value="https://example.org/" ecl="H" :size="296" label="Inscription à l’événement" />
</template>
```

```jsx
import { QRCodeCanvas } from 'qrcode-universal/react'

export function Ticket({ url }) {
  return <QRCodeCanvas value={url} size={296} ssr="svg" label="Inscription à l’événement" />
}
```

Avec Vue 2, importez les composants depuis `qrcode-universal/vue2` et enregistrez-les localement dans l’option `components`. Les trois intégrations acceptent du texte, des octets ou une matrice déjà encodée. Si vous passez une matrice, omettez les options d’encodage. Pour le rendu côté serveur (SSR), privilégiez SVG. Par défaut, le composant Canvas dessine uniquement côté client. L’option `ssr="svg"` affiche dès le premier rendu un code lisible en attendant que le Canvas soit prêt.

`QRCodeSVG` conserve l’URL du logo dans le rendu serveur et la revérifie au montage pour détecter les échecs survenus avant l’hydratation. Si le style change, Canvas réutilise la requête en cours ou l’image chargée sans relancer les requêtes en échec. Après un échec, relancez le chargement en modifiant `src` ou `crossOrigin`, en retirant puis en rétablissant le logo, ou en remontant le composant. Gérez les erreurs avec `onLogoError` dans React et Vue 3 TSX ou `logo-error` dans les modèles Vue.

### Styles et logo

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

Pour les dégradés et les découpes à coins arrondis en SVG, fournissez un `idPrefix` stable et unique dans la page. Le rendu SVG et les composants acceptent les chemins relatifs du même site et les URL d’images HTTPS. Pour un export autonome utilisable hors ligne, fournissez les pixels RGBA8 décodés sous la forme `{ width, height, data }`. Sous Node.js, l’application fournit les pixels et la bibliothèque n’effectue aucune requête réseau.

Avant de charger l’image, `checkLogoPlacement` vérifie la position du logo et de son fond en modules. Le fond laisse par défaut un module de marge de chaque côté. En version 1, si vous omettez `x` et `y` et gardez un fond avec marge, le logo centré mesure par défaut 1 × 1 module. Les dimensions explicites ne sont jamais réduites. Tout chevauchement avec une zone réservée déclenche `LOGO_OVERLAP`. En version 7, le centre est réservé. Déplacez ou retirez le logo. Choisissez le niveau H, assurez un contraste suffisant entre les deux extrémités du dégradé et le fond, puis vérifiez la lecture sur les appareils visés.

### Options d’encodage et de rendu

- `encode` utilise `ecl: 'M'` par défaut. Selon le contenu, il choisit un seul segment en mode numérique, alphanumérique ou octet, sélectionne la plus petite version possible et compare les huit masques. Vous pouvez imposer `version` de 1 à 40 et `mask` de 0 à 7. Le texte non ASCII est encodé en UTF-8 avec l’indicateur ECI 26. Les octets bruts sont conservés tels quels.
- `encodeOptimized` choisit les segments par programmation dynamique. Il utilise UTF-8 pour les extensions de Shift_JIS comme `①` et les symboles ambigus comme `～`. Avec `kanji: false`, il écarte le mode Kanji tout en optimisant les segments numériques et alphanumériques. Sans prise en charge de Shift_JIS, il écarte automatiquement le mode Kanji et `encodeKanji` déclenche une erreur.
- `size` vaut 256 pixels par défaut, zone de silence comprise. Chaque côté est limité à 4 096 pixels. La marge `margin` doit mesurer au moins quatre modules. Par défaut, le code est noir sur fond blanc. Les options `dark` et `light` acceptent des couleurs RVB à six chiffres hexadécimaux. `light` accepte aussi `transparent`.
- `toPNG` renvoie toujours une promesse. L’encodeur utilise la compression native lorsqu’elle est disponible et passe sinon au JavaScript pur. L’option `compression: 'store'` impose des blocs non compressés. `toPNGStream` renvoie un itérateur asynchrone que vous pouvez passer directement à `pipeline` dans Node.js.
- `toPNG` lit les pixels du logo dès l’appel et `toPNGStream` au premier appel à `next()`. Vous pouvez ensuite réutiliser les données.
- `drawCanvas` utilise un `pixelRatio` de 1 par défaut. Une fois montés, les composants utilisent par défaut le rapport de pixels de l’appareil. La prise en charge de `Path2D` est détectée automatiquement. Affectez à `path2D` la valeur `'off'` ou une fonction qui crée un tracé compatible. Sous Node.js, fournissez un Canvas compatible avec le contexte 2D.
- `QRError.code` identifie les erreurs d’encodage et de rendu. Par exemple, `DATA_TOO_LONG` indique un dépassement de capacité, `INVALID_SIZE` un espace insuffisant et `SVG_ID_REQUIRED` l’absence du préfixe des identifiants SVG. Les erreurs asynchrones sont transmises par la promesse ou l’itérateur.

### Modes mixtes et écriture d’un PNG en flux

Le point d’entrée avancé permet de réduire la taille du code lorsque du texte contient de longues suites de chiffres. Avec un seul segment en mode octet, l’exemple suivant nécessite la version 2. En créant automatiquement trois segments (numérique, octet, numérique), `encodeOptimized` fait tenir le même contenu dans la version 1. Dans les deux cas, la correction d’erreurs conserve son niveau par défaut, M.

```js
import { createWriteStream } from 'node:fs'
import { pipeline } from 'node:stream/promises'
import { encodeOptimized } from 'qrcode-universal/advanced'
import { toPNGStream } from 'qrcode-universal/png'

const qr = encodeOptimized('01234567890x01234567890')
await pipeline(toPNGStream(qr, { size: 580 }), createWriteStream('ticket.png'))
```

Pour générer des codes par lots dans le navigateur, utilisez `qrcode-universal/worker`. Dans le fichier du Worker, appelez `installQRWorker(self)`. Dans le fil d’exécution principal, passez l’instance du Worker à `createQRWorker`. L’appel `await client.generate({ value, format: 'png' }, signal)` fournit les octets du PNG. Avec `'svg'`, vous obtenez une chaîne de caractères. Une fois le traitement terminé, appelez `client.close()` pour arrêter le Worker.

`generate` copie uniquement les octets visibles dans chaque vue des données d’entrée et des pixels du logo, y compris avec `SharedArrayBuffer`. Suspendez les écritures concurrentes pendant l’appel.

## Exemples et vérifications

Le répertoire `examples/` du dépôt contient la page `vanilla.html` à ouvrir directement après compilation, la démo interactive, un exemple d’export de fichiers sous Node.js, une file de tâches pour Web Workers, un exemple React en JSX et des composants monofichiers pour Vue 2 et Vue 3.

```sh
pnpm typecheck
pnpm test
pnpm test:coverage
pnpm exec playwright install chromium firefox webkit
pnpm test:browser
pnpm test:pack
pnpm bench
```

Les tests dans le navigateur vérifient la démo, le script IIFE, le Worker, l’hydratation après rendu serveur des trois intégrations et le décodage après mise à jour. `pnpm test:coverage` produit le rapport `coverage/lcov.info`.

Les tests d’installation utilisent la même archive dans six projets temporaires et nécessitent un accès au registre des dépendances. Avec `pnpm test:pack --browser`, vous vérifiez aussi le rendu serveur, l’hydratation et les mises à jour de React 18 et Vue 3.2 dans Chromium. Lancez `pnpm test:pack --keep` pour conserver l’archive vérifiée dans `artifacts/`.

## Licence

Ce projet est distribué sous licence MIT. L’encodeur s’appuie sur [QR Code generator v1.8.0](https://github.com/nayuki/QR-Code-generator/tree/v1.8.0/typescript-javascript) de Project Nayuki. La licence d’origine se trouve dans `src/core/vendor/LICENSE` et est incluse dans le paquet sous `dist/LICENSE.nayuki`.
