# Exemples pour le navigateur et Node.js

[Documentation](../README.fr.md) · [Démo](https://idigimon.github.io/qrcode-universal/?lang=fr)

[English](../en/recipes.md) · [简体中文](../zh-CN/recipes.md) · [繁體中文](../zh-TW/recipes.md) · [日本語](../ja/recipes.md) · **Français** · [Español](../es/recipes.md)

**Dans ce chapitre**

- [1. Installer le paquet](#section-1)
- [2. Enregistrer un billet en SVG et en PNG](#section-2)
- [3. Afficher le code dans une page HTML](#section-3)
- [4. Prévisualiser et télécharger dans le navigateur](#section-4)
- [5. TypeScript](#section-5)

Partons de l’URL d’un billet. Le premier exemple produit deux fichiers à partir d’une même matrice. Les exemples suivants sont indépendants. Vous pouvez passer directement à votre environnement.

<a name="section-1"></a>

## 1. Installer le paquet

```sh
pnpm add qrcode-universal
```

Avec npm, exécutez `npm install qrcode-universal`. Un seul paquet fournit tous les chemins d’importation. En JavaScript pur, vous pouvez vous passer de React, de Vue et de bibliothèques graphiques natives. Le paquet fonctionne à partir de Node.js 16.0.0. La compilation du dépôt demande des outils plus récents.

**Pour tester une copie locale**, utilisez Node.js 24 dans le dépôt et exécutez `pnpm install --frozen-lockfile` puis `pnpm pack`. Dans une autre application, lancez `pnpm add /absolute/path/to/qrcode-universal-0.1.0.tgz` en remplaçant le chemin par celui de l’archive obtenue.

<a name="section-2"></a>

## 2. Enregistrer un billet en SVG et en PNG

Enregistrez le code dans `ticket.mjs` et exécutez `node ticket.mjs` dans un répertoire accessible en écriture. L’extension active ESM même dans un projet CommonJS.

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

**Résultat attendu** · `3 29 byte 296`. Les 29 modules et les quatre modules de marge de chaque côté donnent 37 cases. À huit pixels par case, l’image mesure 296 × 296 pixels. Les deux images doivent restituer `https://example.org/t/42` à la lecture. L’encodage ne consulte pas cette URL.

![ticket.png](../assets/ticket.png)

### CommonJS

Enregistrez le fichier sous `ticket.cjs` et lancez `node ticket.cjs`. Les chemins publics sont les mêmes avec `require`. La génération de PNG est asynchrone dans les deux formats de module.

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

## 3. Afficher le code dans une page HTML

Copiez `node_modules/qrcode-universal/dist/qrcode-universal.iife.js` à côté de `index.html` et ouvrez directement la page ci-dessous. Le script expose les fonctions principales et `loadLogo` dans la variable globale `QRCodeUniversal`. Pour l’encodage avancé, les flux, les workers et les composants, utilisez les imports de modules.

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

## 4. Prévisualiser et télécharger dans le navigateur

Utilisez un outil comme Vite pour résoudre l’import du paquet. La même matrice sert à l’aperçu de 296 px et au fichier de 592 px. Le fichier est produit par `toPNG`, indépendamment du CSS et de la densité de l’écran.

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

Les déclarations de types sont incluses. Pour Node.js, réglez `module` et `moduleResolution` sur `NodeNext`. Avec un outil de compilation, utilisez `module: "ESNext"` et `moduleResolution: "Bundler"`. Importez les types avec `import type`. Le point d’entrée principal et cet exemple fonctionnent sans `lib.dom`.

```ts
import { encode, toPNG } from 'qrcode-universal'
import type { EncodeOptions, Input, PNGBytes, QRMatrix } from 'qrcode-universal'

export async function makeTicket(value: Input, options: EncodeOptions = {}): Promise<PNGBytes> {
  const qr: QRMatrix = encode(value, options)
  return toPNG(qr, { size: (qr.size + 8) * 6 })
}
```

Dans le navigateur, incluez les types DOM. Compilez séparément le worker avec les types `WebWorker`. Un `Buffer` de Node.js est déjà un `Uint8Array`. Passez la vue directement pour conserver sa longueur et son décalage.

---

[Documentation](../README.fr.md) · [Encodage et matrice →](encoding.md)
