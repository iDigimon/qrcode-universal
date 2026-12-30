# Rendu et personnalisation des codes QR

[Documentation](../README.fr.md) · [Démo](https://idigimon.github.io/qrcode-universal/?lang=fr)

[English](../en/rendering.md) · [简体中文](../zh-CN/rendering.md) · [繁體中文](../zh-TW/rendering.md) · [日本語](../ja/rendering.md) · **Français** · [Español](../es/rendering.md)

**Dans ce chapitre**

- [Dimensions, marges et alignement sur les pixels](#section-1)
- [Couleurs et dégradés](#section-2)
- [Balise SVG et éléments réutilisables](#section-3)
- [Octets PNG et écriture en flux](#section-4)
- [Canvas et rapport de pixels de l’appareil](#section-5)
- [Sources et chargement du logo](#section-6)
- [Position du logo et protection des motifs fonctionnels](#section-7)
- [Résoudre les erreurs](#section-8)

Encodez les données une seule fois. Vous pouvez réutiliser la même matrice `QRMatrix` pour changer de couleur, de taille ou de format. Privilégiez SVG pour les images à redimensionner, PNG pour obtenir les octets d’un fichier image et Canvas pour actualiser un aperçu sur place.

```js
import { encode, toSVG, toPNG } from 'qrcode-universal'

const qr = encode('https://example.org/', { version: 3, ecl: 'H' })
const style = { size: (qr.size + 8) * 8, margin: 4, dark: '#183c34' }
const svg = toSVG(qr, style)
const png = await toPNG(qr, style)
```

<a name="section-1"></a>

## Dimensions, marges et alignement sur les pixels

Un module correspond à une case de la grille. `qr.size` indique le nombre de modules d’un côté, hors zone de silence. `size` définit la longueur totale d’un côté, zone de silence comprise. Cet entier compris entre 1 et 4096 vaut 256 par défaut. `margin` définit la largeur de la zone de silence sur **chaque côté**, en nombre entier de modules. Sa valeur par défaut et sa valeur minimale sont de 4.

Pour SVG et PNG, `side` vaut `size`. Pour Canvas, il vaut `Math.round(size * pixelRatio)`. Le moteur de rendu calcule le nombre entier maximal de pixels par module qui permet de loger le code dans l’image, puis centre le symbole.

```text
scale = floor(side / (qr.size + 2 * margin))
origin = floor((side - qr.size * scale) / 2)
```

La longueur `side` doit permettre de réserver au moins un pixel par module, marges comprises, sans dépasser 4096 pixels. Dans l’exemple, la version 3 compte 29 modules de côté. À 296 pixels, chaque module occupe 8 pixels de côté et l’origine est décalée de 32 pixels. À 257 pixels, ces valeurs passent à 6 et 41. Si le nombre de pixels restants est impair, le pixel supplémentaire va à droite et en bas.

<a name="section-2"></a>

## Couleurs et dégradés

Les couleurs par défaut sont `#000000` pour `dark` et `#ffffff` pour `light`. Utilisez le signe `#` suivi de six chiffres hexadécimaux. Seul `light` accepte aussi `'transparent'`. Vérifiez le contraste d’un code transparent sur son support final.

L’option `gradient` remplace la couleur unie du premier plan. Renseignez `startColor` et `endColor`. Le dégradé `'linear'` s’étend du coin supérieur gauche au coin inférieur droit du code. Le dégradé `'radial'` part du centre et atteint sa couleur finale à un rayon égal à la moitié de la largeur du code. La zone de silence est exclue dans les deux cas. Sur fond opaque, ni la couleur unie ni les couleurs aux extrémités du dégradé ne peuvent être identiques à celle du fond. Cette vérification ne garantit pas un contraste suffisant.

<a name="section-3"></a>

## Balise SVG et éléments réutilisables

`toSVG` renvoie immédiatement une chaîne contenant le SVG complet. Les dégradés et les logos dont le `borderRadius` est positif exigent un `idPrefix` non vide contenant au moins un caractère autre qu’un espace. Choisissez un préfixe différent pour chaque SVG intégré à la page et conservez le même préfixe côté serveur et côté client. Le moteur convertit les octets UTF-8 du préfixe en hexadécimal et ajoute les suffixes `-fg` et `-clip` pour former les identifiants.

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

`getSVGParts` renvoie la géométrie et les références utiles pour construire votre propre arborescence SVG. Les champs facultatifs apparaissent quand vous activez la fonctionnalité correspondante.

| Champ | Signification |
| --- | --- |
| `size`, `origin`, `scale` | Longueur d’un côté de l’image en pixels, décalage à gauche et en haut en pixels, nombre de pixels par module. |
| `dark`, `light` | Couleurs normalisées du premier plan et du fond. |
| `d` | Segments horizontaux en coordonnées de modules. Utilisez `fill="none"`, un trait d’un module de large et des extrémités de type `butt`. |
| `gradient?` | `type`, `startColor`, `endColor`, l’identifiant `id` généré et la largeur `modules` de la grille. Utilisez `url(#…)` pour appliquer le dégradé au trait. |
| `logo?` | `href`, `x`, `y`, `width`, `height`, `borderRadius` et, le cas échéant, `clipId` et `crossOrigin`. La géométrie s’exprime en modules. |
| `logo.plate?` | Rectangle sous le logo avec `x`, `y`, `width` et `height` en modules et une couleur de remplissage `fill`. |

Dessinez le fond en pixels de sortie. Remplacez les variables dans `translate(origin origin) scale(scale)` par les valeurs renvoyées et appliquez cette transformation au tracé, au fond du logo et à l’image. Si `clipId` est présent, référencez la découpe avec `url(#…)`. Le tracé du code conserve les modules sous le logo. Dessinez donc le fond du logo et l’image en dernier.

<a name="section-4"></a>

## Octets PNG et écriture en flux

`toPNG` renvoie une promesse de type `Promise<PNGBytes>`. Chaque résultat est un `Uint8Array` doté de son propre `ArrayBuffer`, utilisable directement dans `new Blob([bytes], { type: 'image/png' })`. La génération de PNG fonctionne sans DOM ni Canvas. Avec des couleurs unies, le moteur utilise une image à 1 bit en niveaux de gris ou à couleurs indexées. Un logo ou un dégradé active le mode RVB ou RVBA.

```js
import { createWriteStream } from 'node:fs'
import { pipeline } from 'node:stream/promises'
import { encode } from 'qrcode-universal/core'
import { toPNG, toPNGStream } from 'qrcode-universal/png'

const qr = encode('https://example.org/')
const bytes = await toPNG(qr, { size: 512, compression: 'store' })
await pipeline(toPNGStream(qr, { size: 2048 }), createWriteStream('ticket.png'))
```

L’option `compression: 'auto'` utilise la compression deflate native si `CompressionStream` et `ReadableStream` sont disponibles. Sinon, le moteur écrit des blocs non compressés en JavaScript. L’option `'store'` impose ces blocs. Une erreur en cours de compression native fait échouer l’opération.

`toPNGStream` renvoie un générateur asynchrone qui valide les paramètres à la première lecture. Lisez tous les blocs dans l’ordre pour obtenir un seul PNG complet. Quitter la boucle `for await` avant la fin annule la compression en cours. En cas d’erreur ou d’arrêt prématuré, supprimez les données partielles.

Les tableaux de pixels du logo peuvent provenir d’une autre iframe. `toPNG` lit les pixels dès l’appel et `toPNGStream` au premier appel à `next()`. Dès le retour de cet appel, vous pouvez réutiliser le tableau source sans attendre la fin de la compression.

<a name="section-5"></a>

## Canvas et rapport de pixels de l’appareil

`drawCanvas(canvas, qr, options)` réinitialise le tampon de dessin et son type de retour est `void`. Utilisez un Canvas dédié et définissez séparément ses dimensions en CSS. `pixelRatio` doit être un nombre fini strictement positif et vaut 1 par défaut. Cet exemple pour le navigateur plafonne le rapport de pixels pour respecter la taille maximale du tampon.

```js
import { encode, drawCanvas } from 'qrcode-universal'

const canvas = document.createElement('canvas')
document.body.append(canvas)
const size = 296
canvas.style.width = canvas.style.height = size + 'px'
const pixelRatio = Math.min(window.devicePixelRatio || 1, 4096 / size)
drawCanvas(canvas, encode('https://example.org/'), { size, pixelRatio })
```

### Path2D et Canvas côté serveur

`path2D: 'auto'` utilise un tracé natif compatible lorsqu’il est disponible. Sinon, le moteur dessine chaque segment horizontal avec `fillRect`. Utilisez `'off'` pour imposer les rectangles ou passez une fonction qui renvoie à chaque appel un nouveau tracé doté de la méthode `rect()`. Chaque Canvas garde en cache un seul tracé. Si seule la couleur change, conservez le contexte, l’objet matrice, la fonction de création et la géométrie pour réutiliser ce tracé.

Sous Node.js, installez une implémentation compatible, par exemple avec `pnpm add @napi-rs/canvas`. Utilisez son propre constructeur de tracés. Le contexte 2D doit prendre en charge `fillRect` et `fillStyle`. Les dégradés nécessitent la méthode de création correspondante et `addColorStop`. Pour les logos, il faut aussi `getImageData` et `putImageData`.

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

## Sources et chargement du logo

SVG accepte une URL ou des pixels décodés dans `logo.src`. L’URL reste une référence externe. Utilisez un chemin relatif ou une URL HTTPS sans identifiants intégrés. Les URL commençant par `//`, `http:`, `data:` ou `blob:` sont refusées. PNG et Canvas exigent des pixels décodés. Si vous fournissez des pixels au moteur SVG, il incorpore un PNG au document pour que vous puissiez l’utiliser hors ligne.

Pour essayer cet exemple dans le navigateur, placez `mark.svg` dans le même répertoire que la page. `loadLogo` décode le fichier dans un Canvas distinct. `crossOrigin` vaut `'anonymous'` par défaut. Pour une requête avec authentification, utilisez `'use-credentials'` et assurez-vous que le serveur autorise la requête via CORS. Appelez `controller.abort()` pour annuler un chargement en cours. Si le SVG référence une image externe, `logo.crossOrigin` définit l’attribut de cette image.

Importez `checkLogoPlacement(qr, options?)` et le type `LogoPlacementOptions` depuis `qrcode-universal`. La fonction vérifie le cadre et son fond de manière synchrone, sans télécharger ni décoder d’image. Elle renvoie `void` en cas de succès. En cas d’échec, elle lève une `QRError` de code `INVALID_INPUT` pour une matrice invalide, `INVALID_OPTION` pour une géométrie incorrecte ou `LOGO_OVERLAP` pour un chevauchement ou un dépassement des limites.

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

Sous Node.js, fournissez directement un objet `LogoPixels`. Les dimensions `width` et `height` de la source sont des entiers de 1 à 4096 **en pixels**. `data` doit être un `Uint8Array` ou un `Uint8ClampedArray` contenant exactement `4 * width * height` octets. Les lignes RGBA8 se suivent sans remplissage, avec un canal alpha non prémultiplié. Cet exemple utilise deux pixels de couleurs différentes.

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

## Position du logo et protection des motifs fonctionnels

Le cadre du logo se mesure en **modules**. L’image source est centrée dans ce cadre et conserve ses proportions.

| Option | Valeurs par défaut et limites |
| --- | --- |
| `width`, `height` | Entiers strictement positifs. Une seule dimension fixe les deux côtés. Les dimensions indiquées ne sont jamais réduites. Si vous omettez les deux, le côté mesure `2 * Math.ceil(qr.size / 20) - 1` par défaut. En version 1, il mesure 1 si `x` et `y` sont omis, le fond est activé et `padding` est strictement positif. |
| `x`, `y` | Position du coin supérieur gauche par rapport au code, hors marge. Le logo est centré par défaut. Les décalages fractionnaires sont permis. |
| `excavate` | `true` ajoute un fond opaque de couleur `light`, blanc si le fond du code est transparent. `false` superpose directement l’image en ignorant la marge interne. |
| `padding` | Marge interne de 1 par côté par défaut, toujours positive ou nulle. Le fond du logo s’étend jusqu’aux limites extérieures des modules concernés. |
| `borderRadius` | Rayon de 0 par défaut, compris entre 0 et la moitié du plus petit côté du cadre. |

Le cadre et son fond doivent rester entièrement dans le code et éviter tous les modules fonctionnels, même clairs. En version 7, même un logo centré d’un seul module recouvre un repère d’alignement. Déplacez-le ou retirez-le. Pour un code avec logo, commencez par `ecl: 'H'` et vérifiez la lecture de l’image à sa taille réelle d’affichage ou d’impression.

<a name="section-8"></a>

## Résoudre les erreurs

Consultez `QRError.code`. Les opérations SVG et Canvas lèvent des exceptions synchrones. Placez les appels `await` à `loadLogo` et `toPNG` dans le bloc `try`. Pour une sortie en flux, incluez toute la boucle dans ce bloc.

| Code | Vérification ou solution |
| --- | --- |
| `INVALID_INPUT` | Passez une matrice obtenue avec `encode()`. |
| `INVALID_OPTION` | Vérifiez la syntaxe des couleurs, le contraste, la marge, le rapport de pixels, la compression et les données du logo. |
| `INVALID_SIZE` | Augmentez les dimensions de sortie ou réduisez le rapport de pixels si le tampon dépasse 4096 pixels de côté. |
| `SVG_ID_REQUIRED` | Fournissez un `idPrefix` stable et unique. |
| `LOGO_LOAD_FAILED` | Vérifiez les API du navigateur, l’accessibilité de l’URL, les règles CORS et une éventuelle annulation. |
| `LOGO_OVERLAP` | Éloignez le logo des motifs réservés ou réduisez sa taille. |
| `CANVAS_UNAVAILABLE` | Vérifiez le contexte 2D et les opérations nécessaires au style choisi. |
| `PNG_ENCODE_FAILED` | Supprimez les données partielles et réessayez avec `compression: 'store'` si nécessaire. |

---

[← Encodage et matrice](encoding.md) · [Documentation](../README.fr.md) · [Composants et SSR →](components.md)
