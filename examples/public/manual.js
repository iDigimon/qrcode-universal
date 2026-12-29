const languages = document.querySelector('details')
document.addEventListener('click', event => {
  if (!languages.contains(event.target)) languages.open = false
})
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && languages.open) {
    languages.open = false
    languages.querySelector('summary').focus()
  }
})
const menu = document.querySelector('.chapters')
const active = menu.querySelector('[aria-current]')
function showChapter() {
  if (active) menu.scrollLeft = active.offsetLeft - menu.offsetLeft - 12
}
showChapter()
window.addEventListener('resize', showChapter)

// Chapters share section numbers across translations.
for (const link of languages.querySelectorAll('a')) {
  link.addEventListener('click', () => {
    if (/^#section-\d+$/.test(location.hash)) link.hash = location.hash
    try { localStorage.setItem('qrcode-universal.language', link.hreflang) } catch { /* Storage may be blocked. */ }
  })
}

if (navigator.clipboard) {
  const { copy, copied } = document.body.dataset
  for (const block of document.querySelectorAll('pre > code')) {
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = copy
    const pre = block.parentElement
    pre.dataset.format = block.className.replace('language-', '')
    pre.prepend(button)
    button.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(block.textContent)
        button.textContent = copied
        setTimeout(() => { button.textContent = copy }, 1600)
      } catch {
        window.getSelection().selectAllChildren(block)
      }
    })
  }
}
