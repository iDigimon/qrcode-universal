// Run after pnpm build. Bundle the interactive example for file://, including
// the sample logo. Reading the inline mark avoids file-origin CORS restrictions.
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { build } from 'esbuild'

const text = path => readFile(path, 'utf8')
const [html, css, mark, license, language] = await Promise.all([
  text('examples/index.html'), text('examples/style.css'), readFile('examples/public/mark.svg'), text('LICENSE'),
  text('examples/public/language.js'),
])
const { outputFiles } = await build({
  entryPoints: ['examples/main.js'], bundle: true, write: false, format: 'iife',
  target: 'es2020', minify: true, legalComments: 'inline',
  plugins: [{
    name: 'inline-sample-logo',
    setup(build) {
      build.onResolve({ filter: /^qrcode-universal\/browser$/, namespace: 'file' }, () => ({
        path: 'logo', namespace: 'offline',
      }))
      build.onLoad({ filter: /.*/, namespace: 'offline' }, () => ({
        resolveDir: process.cwd(),
        contents: `import { loadLogo as loadImage } from 'qrcode-universal/browser'
        export async function loadLogo(src, options) {
          if (src !== './mark.svg') return loadImage(src, options)
          const img = document.querySelector('header img')
          await img.decode()
          const canvas = document.createElement('canvas')
          canvas.width = img.naturalWidth
          canvas.height = img.naturalHeight
          const ctx = canvas.getContext('2d')
          ctx.drawImage(img, 0, 0)
          return ctx.getImageData(0, 0, canvas.width, canvas.height)
        }`,
      }))
    },
  }],
})
const page = html
  .replaceAll('"/mark.svg"', '"data:image/svg+xml;base64,' + mark.toString('base64') + '"')
  .replace('<script src="/language.js"></script>', () => '<script>' + language + '</script>')
  .replace('<link rel="stylesheet" href="./style.css">', () => '<style>' + css + '</style>')
  .replace('<script type="module" src="./main.js"></script>', () =>
    '<!--\n' + license + '-->\n<script>' + outputFiles[0].text + '</script>')
await mkdir('examples/output', { recursive: true })
await writeFile('examples/output/playground.html', page)
console.log('Saved examples/output/playground.html')
