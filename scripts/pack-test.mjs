// Pack once, then install that exact artifact outside of this project's node_modules.
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { copyFileSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { join, posix } from 'node:path'
import { tmpdir } from 'node:os'
import { build } from 'esbuild'
import assert from 'node:assert/strict'

const root = mkdtempSync(join(tmpdir(), 'qru-pack-'))
const tar = join(root, 'qrcode-universal.tgz')
const tsc = createRequire(import.meta.url).resolve('typescript/bin/tsc')
const pnpm = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm'
const run = (cwd, cmd, ...args) => execFileSync(cmd, args, { cwd, stdio: 'inherit' })
const minNode = process.env.QR_MIN_NODE

const matrix = {
  plain: {},
  vue2: { vue: '2.7.16' },
  vue3: { vue: '3.5.22' },
  // Vue 3.2.0's own VNode declaration fails the stricter generic constraints
  // introduced after TS 4.7. Use the first NodeNext compiler for this extra peer.
  vue3min: { vue: '3.2.0', '@vue/server-renderer': '3.2.0', typescript: '4.7.4' },
  react18: { react: '18.3.1', 'react-dom': '18.3.1', '@types/react': '18.3.20' },
  react19: { react: '19.1.1', '@types/react': '19.1.16' },
}

try {
  run(process.cwd(), pnpm, 'pack', '--out', tar)
  for (const [name, deps] of Object.entries(matrix)) {
    const cwd = join(root, name)
    mkdirSync(cwd)
    const write = (file, data) => writeFileSync(join(cwd, file), data)
    write('package.json', JSON.stringify({ private: true, type: 'module',
      dependencies: { 'qrcode-universal': 'file:../qrcode-universal.tgz', ...deps } }))
    run(cwd, pnpm, 'install', '--ignore-scripts', '--reporter=silent')
    const adapter = name === 'plain' ? '' : deps.react ? 'react' : name === 'vue2' ? 'vue2' : 'vue3'
    const common = ['','/core','/svg','/canvas','/png','/browser','/worker','/advanced']
    const paths = [...common, ...(adapter ? ['/' + adapter] : []), ...(adapter === 'vue3' ? ['/vue'] : [])]
    write('check.mjs', `
      import assert from 'node:assert/strict'
      import {createRequire} from 'node:module'
      const require = createRequire(import.meta.url)
      const pkg = require('./node_modules/qrcode-universal/package.json')
      assert.equal(pkg.engines.node, '>=16.0.0')
      if (process.argv.includes('--minimum')) assert.equal('>=' + process.versions.node, pkg.engines.node)
      for (const peer of ${JSON.stringify(['react', 'vue'].filter(p => !(p in deps)))}) {
        assert.throws(() => require.resolve(peer), {code:'MODULE_NOT_FOUND'})
        for (const subpath of peer === 'react' ? ['react'] : ['vue2','vue3','vue']) {
          const path = 'qrcode-universal/' + subpath
          assert.throws(() => require(path), {code:'MODULE_NOT_FOUND'})
          await assert.rejects(import(path), {code:'ERR_MODULE_NOT_FOUND'})
        }
      }
      for (const load of [path => import(path), require]) {
        const api = {}
        for (const path of ${JSON.stringify(paths)}) api[path] = await load('qrcode-universal' + path)
        assert.equal(api[''].encode, api['/core'].encode)
        assert.equal(api[''].drawCanvas, api['/canvas'].drawCanvas)
        assert.equal(typeof api['/browser'].loadLogo, 'function')
        assert.equal(typeof api['/worker'].createQRWorker, 'function')
        assert.equal(typeof api['/png'].toPNGStream, 'function')
        assert.equal(api['/advanced'].encodeKanji('東京').mode, 'kanji')
        const qr = api[''].encode('二维码🚀', {ecl:'H'})
        assert.equal(api['/advanced'].encodeOptimized('東京', { kanji: false }).mode, 'byte')
        assert.equal(api[''].checkLogoPlacement(qr, { width: 3 }), undefined)
        const logo = {src:{width:1, height:1, data:Uint8Array.of(0,64,128,255)}, width:3}
        assert.match(api['/svg'].toSVG(qr), /^<svg /)
        assert(api['/svg'].toSVG(qr, {logo}).includes('data:image/png;base64,'))
        const bytes = await api['/png'].toPNG(qr, {logo})
        assert.deepEqual([...bytes.slice(1,4)], [80,78,71])
        if (typeof CompressionStream === 'undefined') {
          assert.deepEqual(bytes, await api['/png'].toPNG(qr, {logo, compression:'store'}))
        }
        if ('${adapter}') {
          const components = api['/${adapter}']
          assert(components.QRCodeSVG && components.QRCodeCanvas)
          if (api['/vue']) assert.equal(api['/vue'].QRCodeSVG, components.QRCodeSVG)
        }
      }
      assert.throws(() => require('qrcode-universal/dist/core.cjs'), {code:'ERR_PACKAGE_PATH_NOT_EXPORTED'})
    `)
    run(cwd, process.execPath, 'check.mjs')
    if (minNode) {
      run(cwd, minNode, 'check.mjs', '--minimum')
      console.log(name, 'Node.js 16.0.0 ESM and CJS passed')
    }
    const adapterTypes = adapter ? `
      import * as UI from 'qrcode-universal/${adapter}'
      const props: UI.QRCodeSVGProps = {value: qr, size: 200}
      const svg = UI.QRCodeSVG
      const canvas = UI.QRCodeCanvas
      ${adapter === 'vue3' ? "import { QRCodeSVG } from 'qrcode-universal/vue'" : ''}
    ` : ''
    const code = `
      import * as QR from 'qrcode-universal'
      import {encode} from 'qrcode-universal/core'
      import {toSVG} from 'qrcode-universal/svg'
      import {toPNG, toPNGStream} from 'qrcode-universal/png'
      import {encodeOptimized, type OptimizeOptions} from 'qrcode-universal/advanced'
      import {drawCanvas} from 'qrcode-universal/canvas'
      const qr: QR.QRMatrix = encode('hello', {ecl:'H'})
      // @ts-expect-error The public accessor is frozen together with the matrix
      qr.get = () => false
      const box: QR.LogoPlacementOptions = { width: 1 }
      const checked: void = QR.checkLogoPlacement(qr, box)
      const opts: OptimizeOptions = { kanji: false }
      const markup: string = toSVG(qr)
      const bytes: Promise<Uint8Array> = toPNG(qr)
      const stream: AsyncIterable<Uint8Array> = toPNGStream(encodeOptimized('123ABC', opts))
      const draw: typeof QR.drawCanvas = drawCanvas
      ${adapterTypes}
    `
    write('types.mts', code)
    write('types.cts', code)
    const args = ['--noEmit', '--strict', '--lib', adapter ? 'es2020,dom' : 'es2020', '--target', 'es2020']
    const jsx = []
    if (adapter === 'vue3' || adapter === 'react') {
      const paths = adapter === 'react' ? ['react'] : ['vue3', 'vue']
      for (const path of paths) {
        const file = path + '.tsx'
        jsx.push(file)
        write(file, `
          import { QRCodeSVG, QRCodeCanvas } from 'qrcode-universal/${path}'
          import type { QRError } from 'qrcode-universal'
          const report = (error: QRError) => console.log(error.code)
          const svg = <QRCodeSVG value="A" onLogoError={report} />
          const canvas = <QRCodeCanvas value="A" ssr="svg" onLogoError={report} />
          // @ts-expect-error The event carries a QRError
          const badCanvas = <QRCodeCanvas value="A" onLogoError={(error: number) => alert(error)} />
          // @ts-expect-error SVG reports the same payload
          const badSVG = <QRCodeSVG value="A" onLogoError={(error: number) => alert(error)} />
        `)
      }
      if (adapter === 'react') args.push('--jsx', 'react-jsx')
      else if (name === 'vue3') args.push('--jsx', 'preserve', '--jsxImportSource', 'vue')
      else args.push('--jsx', 'preserve') // Vue 3.2 uses its global JSX namespace
    }
    const compiler = deps.typescript ? join(cwd, 'node_modules/typescript/bin/tsc') : tsc
    run(cwd, process.execPath, compiler, ...args, '--module', 'NodeNext', 'types.mts', 'types.cts', ...jsx)
    if (!deps.typescript) {
      run(cwd, process.execPath, tsc, ...args, '--module', 'esnext', '--moduleResolution', 'bundler', 'types.mts', ...jsx)
    }
    if (process.argv.includes('--browser') && (name === 'vue3min' || name === 'react18')) {
      const { checkPackedHydration } = await import('./hydration/packed.mjs')
      await checkPackedHydration(cwd, adapter)
      console.log(name, 'installed package SSR, hydration and update passed')
    }
    if (!adapter) {
      // Language links should also work in the installed package, without a checkout.
      const packageRoot = join(cwd, 'node_modules/qrcode-universal')
      const locales = ['en', 'zh-CN', 'zh-TW', 'ja', 'fr', 'es']
      const guides = locales.map(lang => lang === 'en' ? 'docs/README.md' : 'docs/README.' + lang + '.md')
      const chapters = ['recipes', 'encoding', 'rendering', 'components', 'workers', 'troubleshooting']
      const inspectGuide = (file, targets) => {
        const markdown = readFileSync(join(packageRoot, file), 'utf8')
        for (const target of targets) {
          if (target === file) continue
          const href = posix.relative(posix.dirname(file), target)
          assert(markdown.includes('](' + href + ')'), 'Missing link from ' + file + ' to ' + target)
        }
      }
      inspectGuide('README.md', guides)
      for (const [i, lang] of locales.entries()) {
        const pages = chapters.map(topic => 'docs/' + lang + '/' + topic + '.md')
        inspectGuide(guides[i], [...guides, ...pages])
        for (const [j, page] of pages.entries()) {
          const variants = locales.map(locale => 'docs/' + locale + '/' + chapters[j] + '.md')
          inspectGuide(page, [guides[i], ...variants])
        }
      }
      assert(readFileSync(join(packageRoot, 'docs/assets/ticket.png')).length > 0)
      write('worker.mts', `
        import { installQRWorker } from 'qrcode-universal/worker'
        installQRWorker(self)
      `)
      write('browser.mts', `
        import { createQRWorker } from 'qrcode-universal/worker'
        import { loadLogo } from 'qrcode-universal/browser'
        import { drawCanvas, encode, toPNG } from 'qrcode-universal'
        import { toPNGStream } from 'qrcode-universal/png'
        const client = createQRWorker(new Worker('worker.js'))
        const file = client.generate({ value:'abc', format:'png' })
        const qr = encode('abc')
        new Blob([await file, await toPNG(qr)])
        for await (const chunk of toPNGStream(qr)) new Blob([chunk])
        const canvas = document.createElement('canvas')
        drawCanvas(canvas, encode('abc'), {logo:{src:await loadLogo('/mark.png')}})
      `)
      for (const [file, lib] of [['worker.mts','webworker'], ['browser.mts','dom']]) {
        run(cwd, process.execPath, tsc, '--noEmit', '--strict', '--lib', 'es2020,' + lib, '--module', 'NodeNext', file)
      }
      const { metafile } = await build({ stdin: { contents: "import {encode} from 'qrcode-universal/core'; console.log(encode('test'))", resolveDir: cwd },
        bundle: true, metafile: true, write: false, platform: 'browser' })
      assert(!Object.keys(metafile.inputs).some(p => /\/(render|adapters|png)\//.test(p)))
    }
    console.log(name, 'ESM, CJS and TS passed')
  }
  if (process.argv.includes('--keep')) {
    const { name, version } = createRequire(import.meta.url)('../package.json')
    const out = join('artifacts', name + '-' + version + '.tgz')
    mkdirSync('artifacts', { recursive: true })
    copyFileSync(tar, out)
    console.log('Saved tested tarball:', out)
  }
} finally {
  rmSync(root, { recursive: true, force: true })
}
