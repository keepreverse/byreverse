import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { useLanguage } from './i18n'

type Glyph = 'pause' | 'play'
export function Icon({ name }: { name: Glyph }) {
  return <svg className={'icon icon-' + name} width="24" height="24" viewBox="0 0 24 24"
    fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {name === 'play' && <path fill="currentColor" d="M7 4.7a.6.6 0 0 1 .9-.5l11.4 7.3a.6.6 0 0 1 0 1L7.9 19.8a.6.6 0 0 1-.9-.5Z"/>}
    {name === 'pause' && <path strokeWidth="3.6" d="M8.25 5.5v13m7.5-13v13"/>}
  </svg>
}

export function Headline() {
  const { t, lang } = useLanguage()
  const [lead, accent] = t.headline
  return <h1 lang={lang}>
    <span className="headline-word">{lead}</span>{' '}
    <span className="headline-word">{accent}</span>
  </h1>
}

export function AllWorks() {
  const { t } = useLanguage()
  return <Link to="/portfolio" className="action portfolio-link">
    <span>{t.viewAll}</span>
  </Link>
}

// Pages serves each work from a directory. Avoid a redirect on refresh,
// which can discard the history state used to return to the drum or grid.
export function artworkPath(id: string) {
  return '/portfolio/' + id + '/'
}

export function Empty({ text }: { text: string }) {
  return <section className="empty">
    <h1>{text}</h1>
  </section>
}

export function ratioStyle({ width, height }: { width: number; height: number }) {
  return { '--ratio': width / height } as CSSProperties
}
