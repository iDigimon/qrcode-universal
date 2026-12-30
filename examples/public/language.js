// Share the language picker between the interactive, offline and plain JS examples.
const translations = {
  en: {
    name: 'English', language: 'Language', auto: 'Auto', docs: 'Documentation',
    heading: 'Create a QR code', intro: 'Preview changes as you type. Your QR content stays in this browser.',
    content: 'URL or text', correction: 'Error correction', size: 'Export size',
    foreground: 'Foreground color', solid: 'Solid', linear: 'Linear', radial: 'Radial',
    start: 'Start color', end: 'End color', logo: 'Add a logo in the center',
    logoSettings: 'Logo settings', logoSource: 'Image URL',
    logoSourceHint: 'Use a relative path or an HTTPS URL. External images must allow CORS.',
    logoUnits: 'Measurements are in QR modules.', logoWidth: 'Width', logoHeight: 'Height',
    logoRadius: 'Corner radius', logoPadding: 'Padding', logoExcavate: 'Clear modules behind the logo',
    logoCrossOrigin: 'Cross-origin mode', logoDefault: 'Default (anonymous)', logoLoading: 'Loading logo…',
    format: 'Preview format', image: 'Generated QR code', mask: 'Mask',
    saveSVG: 'Download SVG', savePNG: 'Download PNG',
    INVALID_INPUT: 'Enter a URL or some text.',
    DATA_TOO_LONG: 'Shorten the text or lower the error correction level.',
    logoSourceError: 'Use a relative path or an HTTPS URL for an image up to 4096 px on each side.',
    logoSizeError: 'Use positive whole numbers for width and height. Padding must be zero or greater.',
    logoRadiusError: 'Set the corner radius between zero and half the shorter side.',
    centerReserved: 'The center of this QR code is reserved. Turn off the logo to continue.',
    LOGO_OVERLAP: 'The logo covers a reserved area. Reduce its size or padding, or turn it off.',
    LOGO_LOAD_FAILED: 'Could not load the logo. Check the image URL and CORS settings.',
    INVALID_OPTION: 'Choose a foreground color other than white.',
    exportError: 'Could not export the PNG.', error: 'Could not generate the QR code. Check your input.',
  },
  'zh-CN': {
    name: '简体中文', language: '语言', auto: '自动', docs: '使用文档',
    heading: '生成二维码', intro: '边编辑边预览，二维码内容只在当前浏览器中处理。',
    content: '网址或文本', correction: '纠错级别', size: '导出尺寸',
    foreground: '前景颜色', solid: '纯色', linear: '线性渐变', radial: '径向渐变',
    start: '起始颜色', end: '结束颜色', logo: '添加中心 Logo',
    logoSettings: 'Logo 设置', logoSource: '图片地址',
    logoSourceHint: '可使用相对路径或 HTTPS 地址。外部图片需允许跨域访问（CORS）。',
    logoUnits: '尺寸以二维码模块为单位。', logoWidth: '宽度', logoHeight: '高度',
    logoRadius: '圆角半径', logoPadding: '留白', logoExcavate: '清除 Logo 背后的模块',
    logoCrossOrigin: '跨域模式', logoDefault: '默认（anonymous）', logoLoading: '正在加载 Logo…',
    format: '预览格式', image: '生成的二维码', mask: '掩码',
    saveSVG: '下载 SVG', savePNG: '下载 PNG',
    INVALID_INPUT: '请输入网址或文本。',
    DATA_TOO_LONG: '内容过长，请缩短文本或降低纠错级别。',
    logoSourceError: '请使用相对路径或 HTTPS 地址，图片宽高均不能超过 4096 像素。',
    logoSizeError: '宽度和高度必须为正整数，留白不能小于 0。',
    logoRadiusError: '圆角半径不能小于 0，也不能超过短边的一半。',
    centerReserved: '此二维码的中心是功能图案，无法放置 Logo。请关闭中心 Logo。',
    LOGO_OVERLAP: 'Logo 与功能图案重叠，请缩小 Logo、减少留白或关闭 Logo。',
    LOGO_LOAD_FAILED: '无法加载 Logo，请检查图片地址和跨域设置（CORS）。',
    INVALID_OPTION: '请选择白色以外的前景色。',
    exportError: 'PNG 导出失败。', error: '生成失败，请检查输入。',
  },
  'zh-TW': {
    name: '繁體中文', language: '語言', auto: '自動', docs: '使用說明',
    heading: '產生 QR Code', intro: '編輯時即可預覽，QR Code 內容只會在這個瀏覽器中處理。',
    content: '網址或文字', correction: '容錯等級', size: '匯出尺寸',
    foreground: '前景顏色', solid: '單色', linear: '線性漸層', radial: '放射漸層',
    start: '起始顏色', end: '結束顏色', logo: '在中央加入標誌',
    logoSettings: '標誌設定', logoSource: '圖片網址',
    logoSourceHint: '可使用相對路徑或 HTTPS 網址。外部圖片須允許跨來源存取（CORS）。',
    logoUnits: '尺寸以 QR Code 模組為單位。', logoWidth: '寬度', logoHeight: '高度',
    logoRadius: '圓角半徑', logoPadding: '留白', logoExcavate: '清除標誌背後的模組',
    logoCrossOrigin: '跨來源模式', logoDefault: '預設（anonymous）', logoLoading: '正在載入標誌…',
    format: '預覽格式', image: '產生的 QR Code', mask: '遮罩',
    saveSVG: '下載 SVG', savePNG: '下載 PNG',
    INVALID_INPUT: '請輸入網址或文字。',
    DATA_TOO_LONG: '內容過長，請縮短文字或降低容錯等級。',
    logoSourceError: '請使用相對路徑或 HTTPS 網址，圖片寬高均不得超過 4096 像素。',
    logoSizeError: '寬度和高度須為正整數，留白不得小於 0。',
    logoRadiusError: '圓角半徑不得小於 0，也不得超過短邊的一半。',
    centerReserved: '此 QR Code 的中央為保留區域。請關閉中央標誌。',
    LOGO_OVERLAP: '標誌與保留區域重疊，請縮小標誌、減少留白或關閉標誌。',
    LOGO_LOAD_FAILED: '無法載入標誌，請檢查圖片網址和跨來源設定（CORS）。',
    INVALID_OPTION: '請選擇白色以外的前景色。',
    exportError: '無法匯出 PNG。', error: '無法產生 QR Code，請檢查輸入內容。',
  },
  ja: {
    name: '日本語', language: '言語', auto: '自動', docs: 'ドキュメント',
    heading: 'QRコードを作成', intro: '入力するとプレビューが更新されます。QRコードの内容はブラウザー内でのみ処理されます。',
    content: 'URL またはテキスト', correction: '誤り訂正レベル', size: '出力サイズ',
    foreground: '前景色', solid: '単色', linear: '線形', radial: '放射状',
    start: '開始色', end: '終了色', logo: '中央にロゴを追加',
    logoSettings: 'ロゴの設定', logoSource: '画像の URL',
    logoSourceHint: '相対パスまたは HTTPS の URL を指定してください。外部画像には CORS の許可が必要です。',
    logoUnits: '寸法はQRコードのモジュール単位です。', logoWidth: '幅', logoHeight: '高さ',
    logoRadius: '角丸の半径', logoPadding: '余白', logoExcavate: 'ロゴの背後のモジュールを消す',
    logoCrossOrigin: 'クロスオリジンモード', logoDefault: '既定（anonymous）', logoLoading: 'ロゴを読み込み中…',
    format: 'プレビュー形式', image: '作成したQRコード', mask: 'マスク',
    saveSVG: 'SVG を保存', savePNG: 'PNG を保存',
    INVALID_INPUT: 'URL またはテキストを入力してください。',
    DATA_TOO_LONG: 'テキストを短くするか、誤り訂正レベルを下げてください。',
    logoSourceError: '相対パスまたは HTTPS の URL で、幅と高さがともに 4096 ピクセル以下の画像を指定してください。',
    logoSizeError: '幅と高さには正の整数、余白には 0 以上の値を指定してください。',
    logoRadiusError: '角丸の半径は 0 以上、短辺の半分以下にしてください。',
    centerReserved: 'この QR コードの中央は予約領域です。中央のロゴをオフにしてください。',
    LOGO_OVERLAP: 'ロゴが予約領域と重なっています。ロゴや余白を小さくするか、ロゴを外してください。',
    LOGO_LOAD_FAILED: 'ロゴを読み込めません。画像の URL と CORS の設定を確認してください。',
    INVALID_OPTION: '前景色には白以外の色を選んでください。',
    exportError: 'PNG を保存できませんでした。', error: 'QRコードを作成できません。入力内容を確認してください。',
  },
  fr: {
    name: 'Français', language: 'Langue', auto: 'Auto', docs: 'Documentation',
    heading: 'Créer un code QR', intro: 'L’aperçu se met à jour pendant la saisie. Le contenu du code QR reste dans ce navigateur.',
    content: 'URL ou texte', correction: 'Correction d’erreurs', size: 'Taille de l’image',
    foreground: 'Couleur du code', solid: 'Unie', linear: 'Linéaire', radial: 'Radiale',
    start: 'Couleur de départ', end: 'Couleur de fin', logo: 'Ajouter un logo au centre',
    logoSettings: 'Réglages du logo', logoSource: 'URL de l’image',
    logoSourceHint: 'Utilisez un chemin relatif ou une URL HTTPS. Le serveur des images externes doit autoriser les requêtes CORS.',
    logoUnits: 'Dimensions en modules du code QR.', logoWidth: 'Largeur', logoHeight: 'Hauteur',
    logoRadius: 'Rayon des coins', logoPadding: 'Marge interne', logoExcavate: 'Effacer les modules derrière le logo',
    logoCrossOrigin: 'Mode CORS', logoDefault: 'Auto (anonymous)', logoLoading: 'Chargement du logo…',
    format: 'Format de l’aperçu', image: 'Code QR généré', mask: 'Masque',
    saveSVG: 'Télécharger le SVG', savePNG: 'Télécharger le PNG',
    INVALID_INPUT: 'Saisissez une URL ou du texte.',
    DATA_TOO_LONG: 'Raccourcissez le texte ou réduisez le niveau de correction d’erreurs.',
    logoSourceError: 'Utilisez un chemin relatif ou une URL HTTPS pour une image de 4096 px maximum par côté.',
    logoSizeError: 'La largeur et la hauteur doivent être des entiers supérieurs à 0. La marge interne doit être positive ou nulle.',
    logoRadiusError: 'Le rayon des coins doit être compris entre zéro et la moitié du côté le plus court.',
    centerReserved: 'Le centre de ce code QR est réservé. Désactivez le logo pour continuer.',
    LOGO_OVERLAP: 'Le logo masque une zone réservée. Réduisez sa taille ou sa marge interne, ou désactivez-le.',
    LOGO_LOAD_FAILED: 'Impossible de charger le logo. Vérifiez l’URL de l’image et les paramètres CORS.',
    INVALID_OPTION: 'Choisissez une couleur autre que le blanc pour le code.',
    exportError: 'Impossible d’exporter le PNG.', error: 'Impossible de créer le code QR. Vérifiez le contenu saisi.',
  },
  es: {
    name: 'Español', language: 'Idioma', auto: 'Auto', docs: 'Documentación',
    heading: 'Crear un código QR', intro: 'La vista previa se actualiza al escribir. El contenido del código QR solo se procesa en este navegador.',
    content: 'URL o texto', correction: 'Corrección de errores', size: 'Tamaño de salida',
    foreground: 'Color del código', solid: 'Sólido', linear: 'Lineal', radial: 'Radial',
    start: 'Color inicial', end: 'Color final', logo: 'Añadir un logotipo en el centro',
    logoSettings: 'Ajustes del logotipo', logoSource: 'URL de la imagen',
    logoSourceHint: 'Usa una ruta relativa o una URL HTTPS. El servidor de imágenes externas debe permitir las solicitudes CORS.',
    logoUnits: 'Las medidas se expresan en módulos del código QR.', logoWidth: 'Ancho', logoHeight: 'Alto',
    logoRadius: 'Radio de las esquinas', logoPadding: 'Margen interno', logoExcavate: 'Borrar los módulos detrás del logotipo',
    logoCrossOrigin: 'Modo CORS', logoDefault: 'Auto (anonymous)', logoLoading: 'Cargando el logotipo…',
    format: 'Formato de vista previa', image: 'Código QR generado', mask: 'Máscara',
    saveSVG: 'Descargar SVG', savePNG: 'Descargar PNG',
    INVALID_INPUT: 'Introduce una URL o un texto.',
    DATA_TOO_LONG: 'Acorta el texto o reduce el nivel de corrección de errores.',
    logoSourceError: 'Usa una ruta relativa o una URL HTTPS para una imagen de hasta 4096 px por lado.',
    logoSizeError: 'El ancho y el alto deben ser enteros positivos. El margen interno debe ser mayor o igual que cero.',
    logoRadiusError: 'El radio de las esquinas debe estar entre cero y la mitad del lado más corto.',
    centerReserved: 'El centro de este código QR está reservado. Desactiva el logotipo para continuar.',
    LOGO_OVERLAP: 'El logotipo cubre una zona reservada. Reduce su tamaño o el margen interno, o desactívalo.',
    LOGO_LOAD_FAILED: 'No se pudo cargar el logotipo. Revisa la URL de la imagen y la configuración de CORS.',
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
