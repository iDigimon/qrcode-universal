// Share the language picker between the interactive, offline and plain JS examples.
const translations = {
  en: {
    name: 'English', language: 'Language', auto: 'Auto', docs: 'Documentation',
    heading: 'Create a QR code', intro: 'Preview changes as you type. Your data stays in this browser.',
    content: 'URL or text', correction: 'Error correction', size: 'Export size',
    foreground: 'Foreground color', solid: 'Solid', linear: 'Linear', radial: 'Radial',
    start: 'Start color', end: 'End color', logo: 'Add a logo in the center',
    format: 'Preview format', image: 'Generated QR code', mask: 'Mask',
    saveSVG: 'Download SVG', savePNG: 'Download PNG',
    INVALID_INPUT: 'Enter a URL or some text.',
    DATA_TOO_LONG: 'Shorten the text or lower the error correction level.',
    LOGO_OVERLAP: 'The logo covers a reserved area. Turn it off or change the text.',
    LOGO_LOAD_FAILED: 'The logo could not load. Turn it off and try again.',
    INVALID_OPTION: 'Choose a foreground color other than white.',
    exportError: 'Could not export the PNG.', error: 'Could not generate the QR code. Check your input.',
  },
  'zh-CN': {
    name: '简体中文', language: '语言', auto: '自动', docs: '使用文档',
    heading: '生成二维码', intro: '边编辑边预览，内容只在当前浏览器中处理。',
    content: '网址或文本', correction: '纠错级别', size: '导出尺寸',
    foreground: '前景颜色', solid: '纯色', linear: '线性渐变', radial: '径向渐变',
    start: '起始颜色', end: '结束颜色', logo: '添加中心 Logo',
    format: '预览格式', image: '生成的二维码', mask: '掩码',
    saveSVG: '下载 SVG', savePNG: '下载 PNG',
    INVALID_INPUT: '请输入网址或文本。',
    DATA_TOO_LONG: '内容过长，请缩短文本或降低纠错级别。',
    LOGO_OVERLAP: 'Logo 与功能图案重叠，请关闭 Logo 或调整内容。',
    LOGO_LOAD_FAILED: '无法加载 Logo，请关闭 Logo 后重试。',
    INVALID_OPTION: '请选择白色以外的前景色。',
    exportError: 'PNG 导出失败。', error: '生成失败，请检查输入。',
  },
  'zh-TW': {
    name: '繁體中文', language: '語言', auto: '自動', docs: '使用說明',
    heading: '產生 QR Code', intro: '編輯時即可預覽，內容只會在這個瀏覽器中處理。',
    content: '網址或文字', correction: '容錯等級', size: '匯出尺寸',
    foreground: '前景顏色', solid: '單色', linear: '線性漸層', radial: '放射漸層',
    start: '起始顏色', end: '結束顏色', logo: '在中央加入標誌',
    format: '預覽格式', image: '產生的 QR Code', mask: '遮罩',
    saveSVG: '下載 SVG', savePNG: '下載 PNG',
    INVALID_INPUT: '請輸入網址或文字。',
    DATA_TOO_LONG: '內容過長，請縮短文字或降低容錯等級。',
    LOGO_OVERLAP: '標誌與保留區域重疊，請關閉標誌或修改內容。',
    LOGO_LOAD_FAILED: '無法載入標誌，請關閉標誌後再試一次。',
    INVALID_OPTION: '請選擇白色以外的前景色。',
    exportError: '無法匯出 PNG。', error: '無法產生 QR Code，請檢查輸入內容。',
  },
  ja: {
    name: '日本語', language: '言語', auto: '自動', docs: 'ドキュメント',
    heading: 'QRコードを作成', intro: '入力するとプレビューが更新されます。データはブラウザー内でのみ処理されます。',
    content: 'URL またはテキスト', correction: '誤り訂正レベル', size: '出力サイズ',
    foreground: '前景色', solid: '単色', linear: '線形', radial: '放射状',
    start: '開始色', end: '終了色', logo: '中央にロゴを追加',
    format: 'プレビュー形式', image: '作成したQRコード', mask: 'マスク',
    saveSVG: 'SVG を保存', savePNG: 'PNG を保存',
    INVALID_INPUT: 'URL またはテキストを入力してください。',
    DATA_TOO_LONG: 'テキストを短くするか、誤り訂正レベルを下げてください。',
    LOGO_OVERLAP: 'ロゴが予約領域と重なっています。ロゴを外すか、入力内容を変更してください。',
    LOGO_LOAD_FAILED: 'ロゴを読み込めません。ロゴを外してもう一度お試しください。',
    INVALID_OPTION: '前景色には白以外の色を選んでください。',
    exportError: 'PNG を保存できませんでした。', error: 'QRコードを作成できません。入力内容を確認してください。',
  },
  fr: {
    name: 'Français', language: 'Langue', auto: 'Auto', docs: 'Documentation',
    heading: 'Créer un code QR', intro: 'L’aperçu se met à jour pendant la saisie. Vos données restent dans ce navigateur.',
    content: 'URL ou texte', correction: 'Correction d’erreurs', size: 'Taille de l’image',
    foreground: 'Couleur du code', solid: 'Unie', linear: 'Linéaire', radial: 'Radiale',
    start: 'Couleur de départ', end: 'Couleur de fin', logo: 'Ajouter un logo au centre',
    format: 'Format de l’aperçu', image: 'Code QR généré', mask: 'Masque',
    saveSVG: 'Télécharger le SVG', savePNG: 'Télécharger le PNG',
    INVALID_INPUT: 'Saisissez une URL ou du texte.',
    DATA_TOO_LONG: 'Raccourcissez le texte ou réduisez le niveau de correction d’erreurs.',
    LOGO_OVERLAP: 'Le logo masque une zone réservée. Désactivez le logo ou modifiez le texte.',
    LOGO_LOAD_FAILED: 'Impossible de charger le logo. Désactivez-le et réessayez.',
    INVALID_OPTION: 'Choisissez une couleur autre que le blanc pour le code.',
    exportError: 'Impossible d’exporter le PNG.', error: 'Impossible de créer le code QR. Vérifiez le contenu saisi.',
  },
  es: {
    name: 'Español', language: 'Idioma', auto: 'Auto', docs: 'Documentación',
    heading: 'Crear un código QR', intro: 'La vista previa se actualiza al escribir. Tus datos solo se procesan en este navegador.',
    content: 'URL o texto', correction: 'Corrección de errores', size: 'Tamaño de salida',
    foreground: 'Color del código', solid: 'Sólido', linear: 'Lineal', radial: 'Radial',
    start: 'Color inicial', end: 'Color final', logo: 'Añadir un logotipo en el centro',
    format: 'Formato de vista previa', image: 'Código QR generado', mask: 'Máscara',
    saveSVG: 'Descargar SVG', savePNG: 'Descargar PNG',
    INVALID_INPUT: 'Introduce una URL o un texto.',
    DATA_TOO_LONG: 'Acorta el texto o reduce el nivel de corrección de errores.',
    LOGO_OVERLAP: 'El logotipo cubre una zona reservada. Desactívalo o cambia el texto.',
    LOGO_LOAD_FAILED: 'No se pudo cargar el logotipo. Desactívalo e inténtalo de nuevo.',
    INVALID_OPTION: 'Elige un color distinto del blanco para el código.',
    exportError: 'No se pudo exportar el PNG.', error: 'No se pudo generar el código QR. Revisa el contenido.',
  },
}

function matchLanguage(tag) {
  if (!tag) return
  const [language, ...parts] = tag.toLowerCase().split(/[-_]/)
  if (language === 'zh') {
    if (parts.includes('hans')) return 'zh-CN'
    return parts.some(part => ['hant', 'tw', 'hk', 'mo'].includes(part)) ? 'zh-TW' : 'zh-CN'
  }
  if (Object.prototype.hasOwnProperty.call(translations, language)) return language
}

function systemLanguage() {
  const preferences = navigator.languages?.length ? navigator.languages : [navigator.language]
  for (const tag of preferences) {
    const match = matchLanguage(tag)
    if (match) return match
  }
  return 'en'
}

const preferenceKey = 'qrcode-universal.language'

function languageSetting() {
  const query = new URL(location.href).searchParams.get('lang')
  let saved
  try { saved = localStorage.getItem(preferenceKey) } catch { /* Storage may be blocked. */ }
  return query === 'auto' ? 'auto' : matchLanguage(query) || matchLanguage(saved) || 'auto'
}

// The documentation landing page also respects the demo's language setting.
function preferredLanguage() {
  const setting = languageSetting()
  return setting === 'auto' ? systemLanguage() : setting
}

customElements.define('qr-language', class extends HTMLElement {
  connectedCallback() {
    if (this.select) return
    const select = this.select = document.createElement('select')
    select.id = 'language'
    select.add(new Option('', 'auto'))
    for (const [locale, messages] of Object.entries(translations)) {
      const option = new Option(messages.name, locale)
      option.lang = locale
      select.add(option)
    }
    this.append(select)

    select.value = languageSetting()
    select.addEventListener('change', () => {
      const automatic = select.value === 'auto'
      try {
        if (automatic) localStorage.removeItem(preferenceKey)
        else localStorage.setItem(preferenceKey, select.value)
      } catch { /* The selector also works without persistent storage. */ }
      if (location.protocol !== 'file:') {
        const url = new URL(location.href)
        if (automatic) url.searchParams.delete('lang')
        else url.searchParams.set('lang', select.value)
        history.replaceState(history.state, '', url)
      }
      this.translate()
    })
    window.addEventListener('languagechange', () => this.translate())
    this.translate()
  }

  translate() {
    const system = systemLanguage()
    const locale = this.select.value === 'auto' ? system : this.select.value
    const text = this.messages = translations[locale]
    this.select.options[0].text = text.auto + ' · ' + translations[system].name
    this.select.setAttribute('aria-label', text.language)
    document.documentElement.lang = locale
    document.title = text.heading + ' · qrcode-universal'
    for (const element of document.querySelectorAll('[data-i18n]')) {
      element.textContent = text[element.dataset.i18n]
    }
    for (const element of document.querySelectorAll('[data-label]')) {
      element.setAttribute('aria-label', text[element.dataset.label])
    }
    const picture = document.getElementById('picture')
    if (picture) picture.alt = text.image
    const docs = document.getElementById('docs')
    if (docs) {
      const file = locale === 'en' ? 'README.md' : 'README.' + locale + '.md'
      docs.href = location.protocol === 'file:'
        ? 'https://github.com/iDigimon/qrcode-universal/blob/main/docs/' + file
        : './docs/' + locale + '/'
      docs.hreflang = locale
    }
    this.dispatchEvent(new Event('localechange'))
  }
})
