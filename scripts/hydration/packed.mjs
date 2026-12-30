// Resolve both the server renderer and the browser client inside the installed
// project so neither half can silently use this checkout's framework version.
import { execFileSync } from 'node:child_process'
import { copyFileSync } from 'node:fs'
import { join } from 'node:path'
import { build } from 'esbuild'
import { chromium } from 'playwright'
import { verifyHydration } from './verify.mjs'

export async function checkPackedHydration(cwd, adapter) {
  for (const file of ['fixture.mjs', adapter + '.mjs']) {
    copyFileSync(new URL(file, import.meta.url), join(cwd, file))
  }
  const renderer = adapter === 'react' ? 'react-dom/server' : '@vue/server-renderer'
  const html = execFileSync(process.execPath, ['--input-type=module', '--eval', `
    import { renderToString } from '${renderer}'
    import { view } from './${adapter}.mjs'
    process.stdout.write(await renderToString(view()))
  `], { cwd, encoding: 'utf8' })
  const { outputFiles } = await build({
    stdin: {
      contents: `import { mount } from './${adapter}.mjs'
        window.updateCode = mount(document.getElementById('app'))`,
      resolveDir: cwd,
    },
    bundle: true, platform: 'browser', write: false, format: 'iife',
    define: {
      'process.env.NODE_ENV': '"development"',
      __VUE_OPTIONS_API__: 'true', __VUE_PROD_DEVTOOLS__: 'false',
    },
  })
  const browser = await chromium.launch()
  try {
    await verifyHydration(browser, html, outputFiles[0].text)
  } finally {
    await browser.close()
  }
}
