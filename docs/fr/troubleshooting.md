# Gestion des erreurs et dépannage

[Documentation](../README.fr.md) · [Démo](https://idigimon.github.io/qrcode-universal/?lang=fr)

[English](../en/troubleshooting.md) · [简体中文](../zh-CN/troubleshooting.md) · [繁體中文](../zh-TW/troubleshooting.md) · [日本語](../ja/troubleshooting.md) · **Français** · [Español](../es/troubleshooting.md)

**Dans ce chapitre**

- [Intercepter les erreurs au bon moment](#section-1)
- [Codes d’erreur](#section-2)
- [Gérer le chevauchement du logo](#section-3)
- [L’image s’affiche mais la lecture échoue](#section-4)
- [Problèmes d’intégration](#section-5)

<a name="section-1"></a>

## Intercepter les erreurs au bon moment

- `encode`, `encodeOptimized`, `encodeKanji`, `toSVG`, `getSVGParts`, `drawCanvas` et `createQRWorker` peuvent lever une exception synchrone.
- Pour `toPNG`, `loadLogo` et `client.generate`, placez `await` dans le bloc `try`. Pour `toPNGStream`, entourez toute la boucle `for await` ou l’appel `await pipeline(...)`. La validation commence à la première lecture.
- Testez `QRError.code`. Le texte du message peut changer. Le type TypeScript `QRErrorCode` réunit les neuf codes ci-dessous. Laissez remonter les erreurs inattendues.

<a name="section-2"></a>

## Codes d’erreur

| `code` | Diagnostic et solution |
| --- | --- |
| `INVALID_INPUT` | Vérifiez les données vides, les substituts UTF-16 isolés, la vue d’octets ou la matrice. Encodez une chaîne non vide ou un `Uint8Array` et transmettez la matrice d’origine au rendu. |
| `INVALID_OPTION` | Vérifiez les types, le mode imposé, les couleurs, l’URL du logo et la taille des pixels. Rétablissez les options une par une à partir des valeurs par défaut. |
| `DATA_TOO_LONG` | Retirez la contrainte `version`. Essayez `encodeOptimized` pour du texte. Sinon, raccourcissez le contenu ou adaptez le niveau de correction. Agrandir l’image ne change pas la capacité. |
| `INVALID_SIZE` | Avec les marges par défaut, prévoyez au moins `qr.size + 8` pixels. La taille demandée et celle du tampon Canvas après arrondi ne doivent pas dépasser 4096. |
| `CANVAS_UNAVAILABLE` | Vérifiez `getContext('2d')` et les méthodes disponibles. Un canevas transféré peut être inutilisable. Essayez un nouveau canevas, SVG ou PNG. |
| `PNG_ENCODE_FAILED` | Écartez les octets incomplets. Réessayez une fois avec `compression: 'store'` pour contourner la compression native. Vérifiez la mémoire des grandes images. |
| `LOGO_LOAD_FAILED` | Vérifiez l’URL, CORS, l’annulation et le contexte du navigateur. Sur le serveur, fournissez des pixels décodés. Dans un composant, utilisez `logo-error` ou `onLogoError`. |
| `LOGO_OVERLAP` | Le logo ou sa plaque déborde ou touche un module réservé. Déplacez-le, réduisez-le ou retirez-le. Augmenter la correction ne désactive pas ce contrôle. |
| `SVG_ID_REQUIRED` | Pour un dégradé ou un logo aux coins arrondis, fournissez un `idPrefix` stable et non vide. Utilisez un préfixe unique pour chaque SVG du document. |

<a name="section-3"></a>

## Gérer le chevauchement du logo

La version 7 comporte un motif d’alignement au centre. Cet exemple déclenche volontairement le contrôle et réessaie sans le logo en conservant le contenu, la version et le niveau de correction.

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

## L’image s’affiche mais la lecture échoue

1. Créez un PNG noir sur blanc sans logo avec `size: (qr.size + 8) * 8` et la marge par défaut. Scannez le fichier d’origine avant tout redimensionnement.
2. Comparez exactement le résultat au contenu initial, notamment les zéros initiaux, les espaces, les caractères Unicode et les sauts de ligne. Pour du binaire, utilisez un décodeur qui expose les octets bruts et comparez-les un à un.
3. Rétablissez chaque style séparément. Vérifiez le contraste de la partie la plus claire du dégradé sur le fond réel, y compris sous les pixels transparents. Conservez les quatre marges lors du recadrage ou de l’impression.
4. Testez le résultat à la taille d’affichage ou d’impression finale, avec les appareils et l’éclairage prévus. Le décodage du fichier ne garantit pas la lecture de l’étiquette imprimée.

<a name="section-5"></a>

## Problèmes d’intégration

**`ERR_PACKAGE_PATH_NOT_EXPORTED`** · Utilisez un chemin public comme `qrcode-universal/png`. Copiez le fichier IIFE pour une balise script classique. Le chemin `qrcode-universal/dist/...` ne fait pas partie des exports publics.

**`RangeError`** · Identifiez l’appel en cause. `qr.get(x, y)` exige des entiers de 0 à `qr.size - 1`. Si la file des workers est pleine, attendez qu’une place se libère. La fermeture des workers et les erreurs du système de fichiers ont aussi leurs propres types d’erreur.

**SSR** · Le Canvas vide avant montage est normal. Pour un aperçu initial, utilisez `ssr="svg"`. Transmettez des données sérialisables entre serveur et client. Le format JSON perd la méthode `get` de la matrice. Gardez des identifiants stables et réutilisez la matrice si seule la couleur change.

---

[← Web Workers](workers.md) · [Documentation](../README.fr.md)
