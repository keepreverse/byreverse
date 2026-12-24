// Each answer loads a fresh document. No gesture or scroll observers in the probe.
const tests: Record<string, string> = {
  '': 'Без шапки и замеров',
  p: 'Шапка без замеров',
  pj: 'Шапка без обработчика',
  j: 'Статическая копия',
  jp: 'Без восстановления прокрутки',
  jj: 'Целая высота страницы',
  jjj: 'Без стилей сайта',
}
const conclusions: Record<string, string> = {
  pp: 'Без замеров плавно даже с шапкой. Нужно сравнить панель и обычную страницу.',
  pjp: 'Проверь обработчик прокрутки в шапке.',
  pjj: 'Рывок связан с присутствием шапки даже без её обработчика.',
  jpp: 'Проверь восстановление прокрутки при переходах.',
  jpj: 'Статическая копия плавная. Проверь активные скрипты приложения.',
  jjp: 'Проверь дробную высоту документа и границу прокрутки.',
  jjjp: 'Проверь стили сайта, включая слои и размеры блоков.',
  jjjj: 'Рывок остался даже без стилей. Сравни структуру документа с простой страницей.',
}

export async function startProbe(path: string, dispose: () => void) {
  if (!Object.hasOwn(tests, path)) path = ''
  const nextFrame = () => new Promise(requestAnimationFrame)
  for (let frame = 0; !document.querySelector('.portfolio, .pricing'); frame++) {
    if (frame >= 300) return
    await nextFrame()
  }
  const style = document.createElement('style')
  style.textContent = `
    .header{position:relative!important}
    .header::before{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}
    #root *,#root *::before,#root *::after{transition:none!important;animation:none!important}
    .diagram{visibility:hidden}.tile{background:#242429}
    #root,main.page{display:block!important;min-height:0!important}.portfolio{--side:435px!important}
    #probe-space{display:grid;place-content:center;color:#cdcbd6;font:15px system-ui;text-transform:none;text-align:center}
    .footer{position:relative}
    #answers{position:absolute;inset:auto 0 0;display:flex;gap:6px;justify-content:center;align-items:center;
      height:38px;color:white;font:14px system-ui;text-transform:none;letter-spacing:normal;background:#111116}
    #answers button{font:inherit;text-transform:none;cursor:pointer;padding:0 12px;border:0;height:36px;
      color:#fff;background:#363444;border-radius:10px}
    #answers button:first-of-type{background:#e8e4f2;color:#15151b}
  `
  document.head.append(style)
  await nextFrame()
  await document.fonts.ready
  await nextFrame()
  let root = document.getElementById('root')!
  const measured = root.getBoundingClientRect().height
  if (path.startsWith('j') && path !== 'jp') {
    // Preserve the actual language, font metrics and grid without React's
    // delegated listeners, router, effects or history restoration.
    const snapshot = root.cloneNode(true) as HTMLElement
    dispose()
    root.replaceWith(snapshot)
    root = snapshot
    history.scrollRestoration = 'auto'
  }
  if (path === 'jj' || path === 'jjj') {
    root.style.height = Math.ceil(measured) + 'px'
  }
  if (path === 'jjj') {
    root.style.overflow = 'clip'
    for (const sheet of Array.from(document.styleSheets)) {
      if (sheet.ownerNode !== style) sheet.disabled = true
    }
    style.textContent += `
      body{margin:0;background:#101014;color:white;font:16px system-ui}
      #root{position:relative}#probe-space{height:102px!important}
      main{padding:0 18px}.footer{position:absolute;bottom:0;width:100%}
      .tile{height:108px;border-bottom:1px solid #777}
      .service{border-top:1px solid #777;padding:12px 0}
      a{color:#bbb}.diagram{display:none}
    `
  }
  // A full navigation can restore the previous trial's bottom position.
  // Start at the top once, before the controls are available.
  window.scrollTo(0, 0)
  const spacer = document.getElementById('probe-space')
  if (spacer) spacer.textContent = (path.length + 1) + ' · ' + tests[path] + ' · Листай вниз'
  const controls = document.createElement('div')
  controls.id = 'answers'
  controls.lang = 'ru'
  const footer = root.querySelector('footer')!
  footer.append(controls)
  const button = (text: string, click: () => void) => {
    const b = document.createElement('button')
    b.textContent = text
    b.onclick = click
    controls.append(b)
  }
  const restart = () => location.replace('?scroll=2')
  const answer = (value: string) => {
    const steps = path + value
    if (Object.hasOwn(tests, steps)) {
      location.replace('?scroll=2&steps=' + steps)
      return
    }
    const code = location.pathname.split('/').filter(Boolean).pop() + ' · ' + steps.toUpperCase()
    const result = document.createElement('dialog')
    result.lang = 'ru'
    result.style.cssText = 'background:#19191f;color:white;font:16px/1.5 system-ui;text-transform:none;border:0;padding:22px;border-radius:16px;width:min(78vw,340px);box-sizing:border-box'
    result.textContent = 'Код для отправки — ' + code + '. ' + conclusions[steps]
    controls.replaceChildren()
    controls.style.cssText = 'position:static;margin-top:18px;background:none'
    result.append(controls)
    document.body.append(result)
    button('Повторить', restart)
    button('Выйти', () => location.replace(location.pathname))
    result.oncancel = e => e.preventDefault()
    result.showModal()
  }
  controls.append('Шаг ' + (path.length + 1))
  button('Плавно', () => answer('p'))
  button('Дёргается', () => answer('j'))
}
