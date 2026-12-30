// Emit one module graph per runtime format. The public entries are thin facades,
// so index, core, renderers and adapters share the same encoder and QRError.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { copyFile, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { build, transform } from 'esbuild'

const require = createRequire(import.meta.url)
const pkg = require('../package.json')
const entries = {
  index: 'index', core: 'core/index', svg: 'render/svg', png: 'render/png',
  canvas: 'render/canvas', browser: 'browser', worker: 'worker', advanced: 'advanced', vue2: 'adapters/vue2/index',
  vue3: 'adapters/vue3/index', react: 'adapters/react/index',
}

// Check the manifest before clearing the last successful build. Both Vue names
// must resolve to the same implementation and declaration files in each format.
const expected = {}
for (const entry of Object.keys(entries)) {
  const path = './dist/' + entry
  expected[entry === 'index' ? '.' : './' + entry] = {
    import: { types: path + '.d.mts', default: path + '.mjs' },
    require: { types: path + '.d.cts', default: path + '.cjs' },
  }
}
expected['./vue'] = expected['./vue3']
assert.deepEqual(pkg.exports, expected, 'Public exports must match the build entries and Vue alias')
assert.equal(pkg.main, pkg.exports['.'].require.default)
assert.equal(pkg.module, pkg.exports['.'].import.default)
assert.equal(pkg.types, pkg.exports['.'].import.types)

await rm('dist', { recursive: true, force: true })
// Only coverage builds need source maps. Keep them out of the npm tarball.
const mapOptions = process.argv.includes('--coverage') ? ['--sourceMap'] : []
// Vue 2 and 3 define conflicting ambient macros. Never load them in one TS program.
for (const project of ['tsconfig.json', 'tsconfig.vue2.json']) {
  execFileSync(process.execPath, [require.resolve('typescript/bin/tsc'), '-p', project, ...mapOptions], { stdio: 'inherit' })
}
const files = await readdir('dist/esm', { recursive: true })
await Promise.all(files.filter(f => f.endsWith('.ts') || f.endsWith('.js')).map(async file => {
  const src = join('dist/esm', file), dest = join('dist/cjs', file)
  await mkdir(dirname(dest), { recursive: true })
  const text = await readFile(src, 'utf8')
  // The local vue2 alias must resolve to the consumer's Vue instance.
  const code = text.replace(/(['"])vue2\1/g, "'vue'")
  if (code !== text) await writeFile(src, code)
  const out = file.endsWith('.js') ? (await transform(code, {
    format: 'cjs', target: 'es2020', legalComments: 'inline',
  })).code : code
  await writeFile(dest, out)
}))
await writeFile('dist/cjs/package.json', '{"type":"commonjs"}\n')
for (const [entry, path] of Object.entries(entries)) {
  const esm = `export * from './esm/${path}.js'\n`
  const directive = entry === 'react' ? "'use client'\n" : ''
  await writeFile(`dist/${entry}.mjs`, directive + esm)
  await writeFile(`dist/${entry}.d.mts`, esm)
  await writeFile(`dist/${entry}.cjs`, directive + `module.exports = require('./cjs/${path}.js')\n`)
  await writeFile(`dist/${entry}.d.cts`, `export * from './cjs/${path}.js'\n`)
}
await copyFile('src/core/vendor/LICENSE', 'dist/LICENSE.nayuki')
await build({
  entryPoints: ['src/iife.ts'], bundle: true, target: 'es2020', platform: 'browser',
  format: 'iife', globalName: 'QRCodeUniversal', minify: true, legalComments: 'inline',
  outfile: 'dist/qrcode-universal.iife.js',
})
for (const paths of Object.values(pkg.exports)) {
  for (const branch of Object.values(paths)) {
    for (const file of Object.values(branch)) await readFile(file)
  }
}
console.log(`Built ${Object.keys(pkg.exports).length} paths (ESM, CJS, declarations) and browser IIFE`)
