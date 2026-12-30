# Génération par lots avec les Web Workers

[Documentation](../README.fr.md) · [Démo](https://idigimon.github.io/qrcode-universal/?lang=fr)

[English](../en/workers.md) · [简体中文](../zh-CN/workers.md) · [繁體中文](../zh-TW/workers.md) · [日本語](../ja/workers.md) · **Français** · [Español](../es/workers.md)

**Dans ce chapitre**

- [Relier deux modules](#section-1)
- [Requête et résultat](#section-2)
- [Limiter la file d’attente](#section-3)
- [Annulation et arrêt](#section-4)

Utilisez `qrcode-universal/worker` si la production de plusieurs images ralentit l’interface. Chaque worker dédié du navigateur appelle la fonction `encode` habituelle et produit du SVG ou du PNG. Pour un aperçu unique, le thread principal évite le coût de démarrage d’un worker.

<a name="section-1"></a>

## Relier deux modules

Placez ces fichiers dans le même dossier d’une application qui compile les workers de type module, par exemple avec Vite. Servez la page en HTTP. Le worker enregistre son écouteur une seule fois. `installQRWorker(self)` renvoie une fonction qui retire cet écouteur.

`qr.worker.js`

```js
import { installQRWorker } from 'qrcode-universal/worker'

installQRWorker(self)
```

`main.js`

```js
import { createQRWorker } from 'qrcode-universal/worker'

const worker = new Worker(new URL('./qr.worker.js', import.meta.url), {
  type: 'module',
})
const client = createQRWorker(worker)
try {
  const bytes = await client.generate({
    value: 'TICKET-42',
    format: 'png',
    encode: { ecl: 'Q' },
    render: { size: 348 },
  })
  const svg = await client.generate({ value: 'TICKET-42', format: 'svg' })
  console.log(bytes[0], svg.startsWith('<svg')) // 137 true
} finally {
  client.close()
}
```

<a name="section-2"></a>

## Requête et résultat

`client.generate(request, signal?)` → `Promise<PNGBytes>` / `Promise<string>`

| `QRRequest` | Type | Utilisation |
| --- | --- | --- |
| `value` | `string` / `Uint8Array` | Obligatoire. Fournissez le contenu brut. La matrice contient une fonction et ne peut pas être clonée. |
| `format` | `'png'` / `'svg'` | Obligatoire. Renvoie les octets PNG ou une chaîne SVG. |
| `encode?` | `EncodeOptions` | `version`, `ecl`, `mask`, `mode` |
| `render?` | `PNGOptions` / `SVGOptions` | `png` → `PNGOptions` · `svg` → `SVGOptions` |

Importez les types `QRRequest`, `QRWorkerClient` et `QRWorkerScope` depuis le module worker. Pour un logo dans un PNG, appelez `loadLogo` dans la page et transmettez les pixels. Le worker n’a pas accès au DOM de la page.

`generate` copie les octets d’entrée et les pixels du logo dès l’appel, même si la tâche est mise en attente ou si les vues utilisent un `SharedArrayBuffer`. Seuls les octets de chaque vue sont copiés. Suspendez les écritures concurrentes pendant l’appel. Dès son retour, vous pouvez réutiliser les tableaux. Seul le nouveau tampon PNG est transféré.

<a name="section-3"></a>

## Limiter la file d’attente

`createQRWorker(source, { concurrency: 1, maxQueue: 32 })` → `QRWorkerClient`

- `concurrency` · De 1 à 32. Chaque worker traite une seule tâche à la fois. À partir de deux, fournissez une fonction qui crée un nouveau Worker à chaque appel.
- `maxQueue` · Entier sûr positif ou nul qui compte uniquement les tâches en attente. Avec `0`, toute nouvelle tâche est refusée si tous les workers sont occupés. Par défaut, 32 tâches peuvent attendre en plus de la tâche active.

Avec deux workers et huit places en attente, envoyez au maximum dix tâches à la fois à ce groupe dédié. Attendez la fin de `consume` avant le lot suivant pour limiter la mémoire utilisée. `Promise.all` conserve l’ordre des entrées.

```js
import { createQRWorker } from 'qrcode-universal/worker'

export async function exportBatch(values, consume, signal) {
  const pool = createQRWorker(
    () => new Worker(new URL('./qr.worker.js', import.meta.url), { type: 'module' }),
    { concurrency: 2, maxQueue: 8 },
  )
  try {
    for (let i = 0; i < values.length; i += 10) {
      const results = await Promise.all(values.slice(i, i + 10).map(value =>
        pool.generate({ value, format: 'png', render: { size: 320 } }, signal)
      ))
      await consume(results, i)
    }
  } finally {
    pool.close()
  }
}
```

<a name="section-4"></a>

## Annulation et arrêt

```js
import { exportBatch } from './batch.js'

const controller = new AbortController()
const timer = setTimeout(() => controller.abort(), 5000)
try {
  await exportBatch(['A', 'B', 'C'], (files, offset) => {
    console.log(offset, files.map(file => file.byteLength))
  }, controller.signal)
} catch (error) {
  if (!controller.signal.aborted || error !== controller.signal.reason) throw error
} finally {
  clearTimeout(timer)
}
```

Enregistrez l’exemple précédent dans `batch.js`. L’annulation rejette la promesse avec `signal.reason` et retire immédiatement les tâches en attente. Un encodage synchrone déjà lancé occupe son worker jusqu’à sa réponse, qui sera ignorée. Le signal n’annule pas `consume`.

Une file pleine entraîne une `RangeError`. Un échec d’encodage ou de rendu rejette la tâche concernée avec une `QRError`. Un événement `error` ou `messageerror` ferme le groupe entier. `close()` rejette les tâches restantes et termine les workers fournis. Vous pouvez rappeler `close()`, mais pas réutiliser le client.

---

[← Composants et SSR](components.md) · [Documentation](../README.fr.md) · [Erreurs et dépannage →](troubleshooting.md)
