import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import './scrollTest.css'

const items = [
  ['sticky', 'Закрепление шапки', '.header{position:relative!important}'],
  ['blur', 'Размытие шапки', '.header::before{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}'],
  ['bg', 'Фон и частицы', ''],
  ['logo', 'Анимация логотипа', ''],
  ['title', 'Анимация вкладки', ''],
  ['motion', 'Переходы и CSS-анимации', '#root *,#root *::before,#root *::after{transition:none!important;animation:none!important}'],
  ['media', 'Медиа и иллюстрации', '.diagram{visibility:hidden}.tile{background:#242429}'],
  ['layout', 'Flex и высота экрана', '#root,main.page{display:block!important;min-height:0!important}.portfolio{--side:435px!important}'],
] as const
const keys = items.map(([id]) => id)
const label = (id: string) => items.find(([key]) => key === id)?.[1]
type Trial = { candidates: string[]; phase: 'bare' | 'split' | 'confirm' }
type Props = { off: string[]; change: (ids: string[]) => void; route: string }

export default function ScrollTest({ off, change, route }: Props) {
  const [open, show] = useState(true)
  const [trial, setTrial] = useState<Trial>()
  const [result, report] = useState('')
  const [copied, copy] = useState(false)
  const data = useRef<number[][]>([])
  const modal = useRef<HTMLDialogElement>(null)
  const footer = document.querySelector<HTMLElement>('.footer')!
  const header = document.querySelector<HTMLElement>('.header')!
  const active = route === 'pricing' || route === 'portfolio'

  useEffect(() => {
    setTrial(undefined)
    report('')
    change([])
    data.current = []
    show(true)
  }, [route, change])

  useEffect(() => {
    if (!active) return
    if (open) {
      modal.current?.showModal()
      return
    }
    // Read only during the gesture. No polling, DOM writes or scroll corrections.
    function sample() {
      const rows = data.current
      if (rows.length >= 1000) return
      rows.push([document.documentElement.scrollHeight, Math.round(visualViewport?.height ?? innerHeight),
        Math.round(footer.getBoundingClientRect().top + scrollY)])
    }
    function start(e: TouchEvent) {
      if ((e.target as Element).closest('.st-launch')) return
      data.current = []
      sample()
    }
    sample()
    window.addEventListener('touchstart', start, { passive: true })
    window.addEventListener('scroll', sample, { passive: true })
    window.visualViewport?.addEventListener('resize', sample)
    return () => {
      window.removeEventListener('touchstart', start)
      window.removeEventListener('scroll', sample)
      window.visualViewport?.removeEventListener('resize', sample)
    }
  }, [active, open, footer])

  if (!active) return null
  const rows = data.current
  const summary = rows.length > 1 ? ['Страница', 'Окно', 'Футер'].map((name, i) => {
    const list = rows.map(r => r[i]!)
    const min = Math.min(...list), max = Math.max(...list)
    return name+' '+(min === max ? min : min+'–'+max)
  }).join(' · ')+' px' : 'После свайпа здесь появятся размеры в пикселях.'
  const settings = items.filter(([id]) => off.includes(id))
  const run = (disabled: string[], next?: Trial) => {
    change(disabled)
    setTrial(next)
    report('')
    data.current = []
    show(false)
    // Only the explicit test buttons start a fresh run at the top.
    window.scrollTo(0, 0)
  }
  function answer(jumped: boolean) {
    if (!trial) return
    const { phase, candidates } = trial
    if (phase === 'confirm' || (phase === 'bare' && jumped)) {
      report(phase === 'bare' ? 'Рывок остался без эффектов. Сравни с простой страницей.' :
        jumped ? 'Одного переключателя недостаточно. Возможен конфликт нескольких настроек.' :
        'Вероятная причина — '+label(candidates[0]!) + '. Отключён только этот пункт.')
      setTrial(undefined)
      return
    }
    // A jump implicates the enabled half. Verify the last candidate
    // by switching off just that setting with everything else enabled.
    const rest = phase === 'bare' ? candidates : candidates.filter(k => off.includes(k) !== jumped)
    if (rest.length === 1) run(rest, { phase: 'confirm', candidates: rest })
    else {
      const enabled = rest.slice(0, Math.ceil(rest.length / 2))
      run(keys.filter(k => !enabled.includes(k)), { phase: 'split', candidates: rest })
    }
  }
  const launcher = <button className="st-launch" onClick={() => { copy(false); show(true) }}>Тест</button>
  const message = [route, summary, 'Выключено — '+(settings.map(s => s[1]).join(', ') || 'ничего'),result].join('\n')
  return <>
    <style>{settings.map(s => s[2]).join('\n')}</style>
    {createPortal(launcher, header)}
    {createPortal(launcher, footer)}
    {open && createPortal(<dialog lang="ru" ref={modal} className="st" onCancel={() => show(false)}>
      <div className="st-row"><strong>Тест прокрутки</strong><button onClick={() => show(false)}>Скрыть</button></div>
      {trial ? <>
        <p>{trial.phase === 'confirm' ? 'Проверка 5 из 5' : trial.phase === 'bare' ? 'Проверка 1 из 5' : 'Проверка '+(5 - Math.log2(trial.candidates.length))+' из 5'} · Как прошёл свайп?</p>
        <div className="st-row"><button onClick={() => answer(false)}>Плавно</button><button onClick={() => answer(true)}>Дёргается</button></div>
      </> : <>
        <p>{result || 'Нажми «Начать поиск», прокрути до конца и открой «Тест» внизу. Повтори тот же свайп после каждого ответа. Всего до 5 проверок.'}</p>
        <button className="st-start" onClick={() => run(keys,{ phase:'bare', candidates:keys })}>Начать поиск</button>
      </>}
      <p className="st-data">{summary}</p>
      <div className="st-row">
        <button onClick={() => run([])}>Как обычно</button>
        <button onClick={() => run(keys)}>Всё выкл.</button>
      </div>
      <details>
        <summary>Вручную · выключено {off.length} из {keys.length}</summary>
        {items.map(([id, name]) => <label key={id}>{name}
          <input type="checkbox" checked={!off.includes(id)} onChange={() => {
            change(off.includes(id) ? off.filter(x => x !== id) : [...off, id])
            setTrial(undefined); report(''); copy(false); data.current = []
          }}/>
        </label>)}
      </details>
      <button onClick={() => {
        const h = document.documentElement.scrollHeight
        location.assign(import.meta.env.BASE_URL+'scroll-plain.html?h='+h)
      }}>Простая страница той же высоты</button>
      <div className="st-row">
        <button onClick={async () => {
          try { await navigator.clipboard.writeText(message); copy(true) }
          catch { window.prompt('Скопируй результат', message) }
        }}>{copied ? 'Скопировано' : 'Копировать итог'}</button>
        <button onClick={() => location.replace(location.pathname)}>Выйти</button>
      </div>
    </dialog>,document.body)}
  </>
}
