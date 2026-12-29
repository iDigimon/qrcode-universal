// Render the public Markdown guides for Vite development and GitHub Pages.
// All links are relative so the output works under a repository subdirectory.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { marked } from 'marked'

const locales = {
  en: ['English', 'User guide', 'On this page', 'Live demo', 'Copy', 'Copied'],
  'zh-CN': ['简体中文', '使用指南', '本页目录', '在线示例', '复制', '已复制'],
  'zh-TW': ['繁體中文', '使用指南', '本頁目錄', '互動範例', '複製', '已複製'],
  ja: ['日本語', '使い方', 'このページの内容', 'デモ', 'コピー', 'コピーしました'],
  fr: ['Français', 'Guide d’utilisation', 'Sur cette page', 'Démo', 'Copier', 'Copié'],
  es: ['Español', 'Guía de uso', 'En esta página', 'Demo', 'Copiar', 'Copiado'],
}

const root = new URL('../docs/', import.meta.url)
const read = path => readFileSync(new URL(path, root), 'utf8')
const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const home = lang => lang === 'en' ? 'README.md' : 'README.' + lang + '.md'

function guide(lang) {
  const source = read(home(lang))
  const table = marked.lexer(source).find(token => token.type === 'table')
  const topics = table.rows.map(([description, title]) => {
    const link = title.tokens[0]
    const file = link.href.split('/').pop().replace(/\.md$/, '.html')
    return { file, title: escape(link.text), description: escape(description.text) }
  })
  return { source, topics }
}

function page(lang, file, { source, topics }) {
  const [name, title, contents, demo, copy, copied] = locales[lang]
  const isIndex = file === 'index.html'
  const markdown = isIndex ? source : read(lang + '/' + file.replace(/\.html$/, '.md'))
  const tokens = marked.lexer(markdown)
  const heading = isIndex ? title : escape(tokens[0].text)
  const menu = [{ file: 'index.html', title }, ...topics]
  const demoURL = '../../?lang=' + lang
  const navigation = menu.map((item, index) =>
    `<a href="${item.file}"${file === item.file ? ' aria-current="page"' : ''}><small>${index ? '0' + index : '•'}</small>${item.title}</a>`
  ).join('')
  const languages = Object.entries(locales).map(([code, [label]]) =>
    `<a href="../${code}/${file}" lang="${code}" hreflang="${code}"${code === lang ? ' aria-current="page"' : ''}>${label}</a>`
  ).join('')

  // The page chrome replaces the Markdown language links and table of contents.
  const start = tokens.findIndex(t => t.type === (isIndex ? 'table' : 'list'))
  if (start < 0) throw new Error('Missing contents in ' + lang + '/' + file)
  const intro = isIndex ? marked.parser([tokens.find(t => t.type === 'paragraph' && !t.text.includes('README'))]) : ''
  const cards = isIndex ? '<div class="cards">' + topics.map(item =>
    `<a href="${item.file}"><strong>${item.title} ↗</strong><span>${item.description}</span></a>`
  ).join('') + '</div>' : ''
  const body = tokens.slice(start + 1)
  const sections = body.filter(t => t.type === 'heading' && t.depth === 2)
  const anchors = sections.map((t, i) => `<a href="#section-${i+1}">${escape(t.text)}</a>`).join('')
  let count = 0
  const content = marked.parser(body)
    .replace(/<p><a name="section-\d+"><\/a><\/p>/g, '')
    .replace(/<h2>/g, () => `<h2 id="section-${++count}">`)
    .replaceAll('<table>', '<div class="table"><table>').replaceAll('</table>', '</table></div>')
    .replace(/href="(?:\.\.\/README(?:\.[\w-]+)?|([\w-]+))\.md"/g, (_, topic) => `href="${topic || 'index'}.html"`)
    .replaceAll('https://idigimon.github.io/qrcode-universal/', '../../')

  return `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${heading} · qrcode-universal</title>
  <link rel="icon" href="../../mark.svg">
  <link rel="stylesheet" href="../../manual.css">
  <script defer src="../../manual.js"></script>
</head>
<body data-copy="${copy}" data-copied="${copied}">
  <header><div>
    <a class="brand" href="index.html"><img src="../../mark.svg" alt="" width="30" height="30">qrcode-universal</a>
    <a class="demo" href="${demoURL}" aria-label="${demo}"><span>${demo}</span> ↗</a>
    <details><summary>${name}</summary><nav>${languages}</nav></details>
  </div></header>
  <main>
    <nav class="chapters" aria-label="${title}">${navigation}</nav>
    <article><h1>${heading}</h1>${intro}${cards}${content}</article>
    <aside><strong>${contents}</strong>${anchors}</aside>
  </main>
</body>
</html>`
}

function files() {
  const output = new Map()
  const links = Object.entries(locales).map(([code, [name]]) =>
    `<a href="./${code}/" hreflang="${code}">${name}</a>`).join(' · ')
  output.set('docs/index.html', `<!doctype html><html lang="en"><meta charset="utf-8">
    <title>qrcode-universal</title><body>${links}
    <script src="../language.js"></script>
    <script>location.replace('./' + preferredLanguage() + '/')</script></body></html>`)
  for (const lang of Object.keys(locales)) {
    const info = guide(lang)
    for (const file of ['index.html', ...info.topics.map(t => t.file)]) {
      output.set('docs/' + lang + '/' + file, page(lang, file, info))
    }
  }
  output.set('docs/assets/ticket.png', readFileSync(new URL('assets/ticket.png', root)))
  return output
}

export function documentation() {
  return {
    name: 'qrcode-universal-docs',
    generateBundle() {
      for (const [fileName, source] of files()) this.emitFile({ type: 'asset', fileName, source })
    },
    configureServer(server) {
      let pages
      server.watcher.add(fileURLToPath(root))
      server.watcher.on('all', (_, path) => {
        if (path.endsWith('.md') || path.endsWith('ticket.png')) pages = undefined
      })
      server.middlewares.use('/docs', (req, res, next) => {
        const path = req.url.split('?')[0]
        pages ??= files()
        const content = pages.get('docs' + path + (path.endsWith('/') ? 'index.html' : ''))
        if (!content) return next()
        res.setHeader('Content-Type', path.endsWith('.png') ? 'image/png' : 'text/html; charset=utf-8')
        res.end(content)
      })
    },
  }
}
