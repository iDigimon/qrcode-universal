# Encoder des données dans une matrice QR

[Documentation](../README.fr.md) · [Démo](https://idigimon.github.io/qrcode-universal/?lang=fr)

[English](../en/encoding.md) · [简体中文](../zh-CN/encoding.md) · [繁體中文](../zh-TW/encoding.md) · [日本語](../ja/encoding.md) · **Français** · [Español](../es/encoding.md)

**Dans ce chapitre**

- [API et options](#section-1)
- [Texte, octets et choix du mode](#section-2)
- [UTF-8 et ECI 26](#section-3)
- [Capacité, correction d’erreurs et masque](#section-4)
- [Lire la matrice et calculer les dimensions](#section-5)
- [Optimiser un texte mixte](#section-6)
- [Imposer le mode Kanji QR](#section-7)
- [Traiter les erreurs](#section-8)

Appelez `encode(value, options?)` pour produire un code QR de modèle 2. L’encodage est synchrone et ne dépend pas du DOM. Réutilisez la matrice obtenue pour changer le format de sortie, les couleurs ou les dimensions en pixels.

```js
import { encode, toSVG, toPNG } from 'qrcode-universal'

const qr = encode('https://example.org/', { ecl: 'H' })
console.log(qr.version, qr.size, qr.mode) // 3 29 'byte'
const svg = toSVG(qr, { size: 296 })
const png = await toPNG(qr, { size: 592 })
```

<a name="section-1"></a>

## API et options

Importez `encode` depuis la racine du paquet ou depuis `qrcode-universal/core`. Ce dernier module exporte aussi `QRError` et les types `Input`, `EncodeOptions`, `Mode`, `Ecl`, `Mask`, `QRMatrix` et `QRErrorCode`. Les trois fonctions d’encodage renvoient une `QRMatrix`.

| Champ de `EncodeOptions` | Valeurs acceptées | Valeur par défaut |
| --- | --- | --- |
| `version` | Entier de 1 à 40 | Si le champ est omis, la plus petite version pouvant contenir les données |
| `ecl` | Type `Ecl` parmi `'L'`, `'M'`, `'Q'` et `'H'` | `'M'` |
| `mode` | `'auto'` ou une valeur de `Mode` parmi `'numeric'`, `'alphanumeric'` et `'byte'` | `'auto'` |
| `mask` | `'auto'` ou un entier de type `Mask` de 0 à 7 | `'auto'` |

Le module `/advanced` exporte `encodeOptimized(text, options?)`, `encodeKanji(text, options?)` et le type `AdvancedOptions = Omit<EncodeOptions, 'mode'>`. Ces deux fonctions exigent une chaîne et refusent toute propriété `mode`, même `mode: 'auto'`.

Pour `encodeOptimized`, le type exporté `OptimizeOptions` étend `AdvancedOptions` avec `kanji?: boolean` (`true` par défaut).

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

## Texte, octets et choix du mode

`Input` accepte une chaîne `string` ou un `Uint8Array` de longueur non nulle. Utilisez une chaîne pour les identifiants commençant par des zéros. L’encodeur préserve les espaces, la casse et la forme de normalisation Unicode d’origine. Les paires de substitution UTF-16 incomplètes sont refusées.

Avec `mode: 'auto'`, `encode` crée un seul segment de données pour toute l’entrée. Le choix suit cet ordre.

1. **Numérique** pour les chiffres ASCII `0–9` uniquement.
2. **Alphanumérique** pour les chiffres ASCII, les majuscules `A–Z`, l’espace ordinaire et les caractères `$%*+-./:`.
3. **Octets** pour les autres textes, convertis en UTF-8, et les données binaires quelconques.

Si vous imposez un mode, tous les caractères doivent y être admis. Les entrées binaires acceptent seulement `'auto'` ou `'byte'`. Un `Buffer` Node.js s’utilise comme un `Uint8Array`. Seuls les octets de la vue fournie sont copiés. Pour un `ArrayBuffer`, une `DataView` ou un autre tableau typé, créez d’abord un `Uint8Array` en respectant le décalage et la longueur souhaités en octets.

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

## UTF-8 et ECI 26

En mode octets, un texte contenant des caractères hors ASCII reçoit un indicateur ECI 26 de 12 bits qui signale l’UTF-8. Cet indicateur est absent des chaînes ASCII et des octets bruts. Au niveau M par défaut, la version 1 contient jusqu’à 14 octets bruts. Dans cet exemple, les mêmes octets accompagnés de l’ECI nécessitent la version 2.

```js
import { encode } from 'qrcode-universal/core'

const text = '二维码🚀a'
const bytes = new TextEncoder().encode(text)
console.log(bytes.length) // 14
console.log(encode(text).version) // 2
console.log(encode(bytes).version) // 1
```

Passez une chaîne pour signaler au lecteur qu’il doit interpréter les données en UTF-8. Pour un protocole binaire, comparez directement les octets décodés. Le jeu de caractères déduit par le lecteur peut modifier le texte affiché.

<a name="section-4"></a>

## Capacité, correction d’erreurs et masque

Une `version` explicite impose cette version exacte. Omettez le champ pour autoriser un symbole plus grand. De L à H en passant par M puis Q, la correction d’erreurs augmente et l’espace réservé aux données diminue. L’encodeur conserve le niveau demandé même si un niveau supérieur tiendrait dans le symbole. Pour intégrer un logo, commencez par H et testez l’image finale à sa taille d’utilisation.

| Segment unique | L | M | Q | H |
| --- | ---: | ---: | ---: | ---: |
| Version 1, octets sans ECI | 17 | 14 | 11 | 7 |

En version 40-L, un segment peut contenir au maximum 7 089 chiffres, 4 296 caractères alphanumériques QR, 2 953 octets sans ECI ou 1 817 caractères du mode Kanji QR. Les en-têtes de segments supplémentaires et l’ECI prennent de la place. La longueur d’une chaîne JavaScript ne suffit donc pas à prévoir la version.

En mode automatique, l’encodeur évalue huit masques et retient celui qui a la plus faible pénalité. En cas d’égalité, il privilégie le plus petit indice. Fixer le masque permet de reproduire un cas de test. Cela n’augmente pas la capacité.

```js
import { encode } from 'qrcode-universal/core'

const bytes = new Uint8Array(15)
console.log(encode(bytes).version) // 2
console.log(encode(bytes, { version: 1, ecl: 'L' }).version) // 1
console.log(encode('hello1').mask, encode('hello2').mask) // 2 0
console.log(encode('hello1', { mask: 5 }).mask) // 5
```

<a name="section-5"></a>

## Lire la matrice et calculer les dimensions

L’objet `QRMatrix` est gelé. Il expose les valeurs effectives de `version`, `ecl`, `mask`, `mode` et `size`. Chaque côté mesure `17 + 4 × version` modules, soit de 21 à 177 modules hors zone de silence. `get(x, y)` renvoie `true` pour un module sombre. Depuis le coin supérieur gauche, les colonnes progressent vers la droite et les lignes vers le bas. Les deux coordonnées doivent être des entiers entre 0 et `size - 1` inclus.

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

Pour obtenir huit pixels par module, ajoutez au moins quatre modules clairs sur chaque bord avant de multiplier par huit. En version 1, chaque côté mesure alors `(21 + 8) × 8 = 232` pixels. Le moteur de rendu centre la grille avec un facteur d’échelle entier et limite chaque côté à 4 096 pixels physiques. Augmenter les dimensions en pixels ne change pas la capacité. Pour un transfert JSON, envoyez les données d’origine et les options, puis réencodez-les à destination. JSON ne conserve pas la méthode `get`.

<a name="section-6"></a>

## Optimiser un texte mixte

`encodeOptimized` utilise la programmation dynamique pour minimiser le nombre total de bits des données, des en-têtes de segments et de l’ECI. Il compare les segments numériques, alphanumériques, d’octets UTF-8 et, si possible, de caractères Kanji. La largeur des champs de comptage change aux versions 10 et 27. L’encodeur évalue donc séparément chaque groupe de versions pertinent.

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

Le `x` minuscule conduit l’encodeur standard à placer toute la chaîne dans un seul segment d’octets. Deux segments numériques de part et d’autre d’un segment d’un octet occupent seulement 122 bits, ce qui tient dans la version 1-M. `mode` vaut `'mixed'` pour plusieurs segments de données et indique le mode utilisé pour un segment unique. L’ECI 26 apparaît une seule fois, avant le premier segment d’octets contenant du texte hors ASCII.

Certains lecteurs interprètent différemment des caractères Shift_JIS. Par défaut, `encodeOptimized` utilise UTF-8 pour les extensions comme `①` et les symboles ambigus comme `～`. Passez `kanji: false` pour exclure tous les segments Kanji. L’encodeur optimise toujours les segments numériques et alphanumériques. UTF-8 peut nécessiter une version plus élevée.

<a name="section-7"></a>

## Imposer le mode Kanji QR

`encodeKanji` utilise 13 bits par caractère admis. Il faut disposer d’un `TextDecoder('shift_jis')` fonctionnel. Chaque caractère doit avoir une correspondance dans les plages à deux octets `0x8140–0x9FFC` ou `0xE040–0xEBBF` du mode Kanji QR. Certains kanas et signes de ponctuation sont admis. Les caractères ASCII, les katakanas de demi-chasse et les émojis sont exclus.

```js
import { encodeKanji } from 'qrcode-universal/advanced'

const qr = encodeKanji('東京カタカナ', { ecl: 'Q' })
console.log(qr.mode, qr.version) // kanji 1
```

Pour un mélange de systèmes d’écriture ou une plateforme sans prise en charge de Shift_JIS, utilisez `encodeOptimized`. Il écarte les segments Kanji indisponibles et peut toujours encoder le texte Unicode en UTF-8.

`encodeKanji` utilise toutes les correspondances disponibles sur la plateforme. Si le texte contient des extensions ou des symboles ambigus, vérifiez le résultat sur les lecteurs visés.

<a name="section-8"></a>

## Traiter les erreurs

Les exceptions d’encodage sont synchrones. Pour les instances de `QRError`, testez `error.code` sans dépendre du libellé du message.

| Erreur | Mesure à prendre |
| --- | --- |
| `INVALID_INPUT` | Recherchez une entrée vide, une séquence Unicode incorrecte, un type non pris en charge ou un caractère absent du répertoire Kanji requis. |
| `INVALID_OPTION` | Vérifiez les types, les plages, la casse, la compatibilité du mode imposé avec les données et la prise en charge de Shift_JIS pour `encodeKanji`. |
| `DATA_TOO_LONG` | Omettez la version si un symbole plus grand convient, essayez la segmentation optimisée ou réduisez les données. |
| `RangeError` | Vérifiez que les coordonnées de `get(x, y)` restent dans la matrice. Il s’agit d’une exception native. |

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

La nouvelle tentative conserve le niveau M et laisse remonter les autres exceptions. Si les données dépassent la capacité de la plus grande version au niveau M, le second appel échoue également.

---

[← Navigateur et Node.js](recipes.md) · [Documentation](../README.fr.md) · [Rendu et styles →](rendering.md)
