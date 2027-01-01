import { memo, useLayoutEffect, useState, type MouseEvent } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { orderLink, type ServiceId } from './data/services'
import type { Artwork, MediaAsset } from './data/artworks'
import { artworkPath, Empty, Headline, ratioStyle } from './Interface'
import { useLanguage } from './i18n'
import { useCatalogue } from './CatalogueProvider'
import { Drum } from './drum/Drum'
import { wrap } from './drum/physics'
import { Media } from './Media'

export const Home = memo(function Home({ entry }: { entry: string | null }) {
  const { featured } = useCatalogue()
  const { t } = useLanguage()
  if (!featured.length) return <section className="empty" hidden={!entry} inert={!entry}>
    <Headline/>
    <p>{t.noWorks}</p>
  </section>
  return <Drum works={featured} entry={entry}/>
})

const Tile = memo(function Tile({ work, eager, hideMedia }: { hideMedia: boolean; work: Artwork; eager: boolean }) {
  const [hover, setHover] = useState(false)
  const [focus, setFocus] = useState(false)
  const panoramic = work.width / work.height >= 2.3
  return <div className={panoramic ? 'tile panoramic' : 'tile'} style={ratioStyle(work)}
    onPointerEnter={e => setHover(e.pointerType === 'mouse')} onPointerLeave={() => setHover(false)}
    onFocus={e => setFocus(e.target.matches(':focus-visible'))}
    onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setFocus(false) }}>
    {!hideMedia && <Media asset={work} to={artworkPath(work.id)} returnTo="/portfolio"
      demo={work.temporary} active={hover || focus} eager={eager}/>}
  </div>
})

export const Gallery = memo(function Gallery({ suspended, hideMedia }: { hideMedia: boolean; suspended: boolean }) {
  const { t } = useLanguage()
  const { works } = useCatalogue()
  if (!works.length) return suspended ? null : <Empty text={t.noWorks}/>
  return <section className="wrap portfolio" aria-label={t.portfolio} hidden={suspended} inert={suspended}>
    <div className="work-grid">
      {works.map((work, index) => <Tile hideMedia={hideMedia} work={work} key={work.id} eager={index < 6 || !!work.temporary}/>)}
    </div>
  </section>
})

export function PortfolioDetail({ id }: { id: string }) {
  const { works } = useCatalogue()
  const { t } = useLanguage()
  const index = works.findIndex(work => work.id === id)
  if (index < 0) return <Empty text={t.unknown}/>
  return <Detail index={index}/>
}

function Detail({ index }: { index: number }) {
  const { works } = useCatalogue()
  const { t, lang } = useLanguage()
  const { state } = useLocation()
  const fromHome = state?.returnTo === '/'
  const fromGrid = state?.returnTo === '/portfolio' || state?.fromGrid === true
  const work = works[index]!
  const [profileOf, setProfileOf] = useState<string>()
  const [presented, setPresented] = useState<MediaAsset>()
  const navigate = useNavigate()
  const multiple = works.length > 1
  const profile = !!work.profile && profileOf === work.id
  const asset = profile && work.profile ? work.profile : work
  const previous = artworkPath(works[wrap(index - 1, works.length)]!.id)
  const next = artworkPath(works[wrap(index + 1, works.length)]!.id)
  useLayoutEffect(() => {
    setProfileOf(undefined)
    if (!multiple) return
    const handle = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.shiftKey || event.metaKey) return
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault()
        navigate(event.key === 'ArrowLeft' ? previous : next, { replace: true, flushSync: true, state })
      }
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  }, [multiple, navigate, previous, next, state, work.id])

  function goBack(event: MouseEvent<HTMLAnchorElement>) {
    // A direct link has no in-app origin. Let the link open the gallery in that case.
    if ((!fromHome && !fromGrid) || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.button) return
    event.preventDefault()
    navigate(-1)
  }

  return <section className="wrap viewer">
    <h1 className="sr-only" aria-live="polite">{asset.description[lang]}</h1>
    <div className="viewer-row">
      {multiple && <Link replace className="neighbor" aria-label={t.previous} state={state} to={previous}>
        <Chevron/>
      </Link>}
      <div className="viewer-item" style={ratioStyle(presented ?? asset)}>
        <Media asset={asset} demo={work.temporary} active controls buffered onPresent={setPresented}/>
        {work.profile && <div className="view-switch">
          <button onClick={() => setProfileOf(undefined)} aria-pressed={!profile}>{t.artwork}</button>
          <button onClick={() => setProfileOf(work.id)} aria-pressed={profile}>{t.inProfile}</button>
        </div>}
      </div>
      {multiple && <Link replace className="neighbor" aria-label={t.next} state={state} to={next}>
        <Chevron/>
      </Link>}
    </div>
    <div className="viewer-actions">
      <Link to={orderLink()} className="action primary">{t.commission}</Link>
      <Link replace to={fromHome ? '/' : '/portfolio'} onClick={goBack} className="action back-works">{t.back}</Link>
    </div>
  </section>
}

function Chevron() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m15 4-8 8 8 8"/>
  </svg>
}

function Diagram({ service }: { service: ServiceId }) {
  return <div aria-hidden="true" className={'diagram diagram-' + service}>
    {service === 'profile' && <div className="profile-head"><span/><i/></div>}
    <div className="panels">
      {Array.from({ length: ({ featured: 1, artwork: 2, workshop: 5, profile: 1 })[service] },
        (_, index) => <span key={index}/>)}
    </div>
  </div>
}

export function Pricing() {
  const { services } = useCatalogue()
  const { t, lang } = useLanguage()
  const format = new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'ru-RU', {
    maximumFractionDigits: 0, useGrouping: true,
  })
  return <section className="wrap pricing" aria-label={t.pricing}>
    <div className="services">
      {services.map(({ id, name, rub }) => <article key={id} className="service">
        <Diagram service={id}/>
        <h2 lang="en">{name}</h2>
        <p>{t.explanations[id]}</p>
        <strong className={rub === null ? 'quote' : 'price'}>
          {rub === null ? t.quote : <><small>{t.from}</small> {format.format(rub)}&nbsp;₽</>}
        </strong>
        <Link to={orderLink(id)} className="order-link" aria-label={t.order + ' — ' + name}>
          {t.order}
        </Link>
      </article>)}
    </div>
  </section>
}

export function Contact() {
  const [query] = useSearchParams()
  const { t } = useLanguage()
  const { channels, services } = useCatalogue()
  const service = services.find(item => item.id === query.get('service'))

  return <section className="wrap contact">
    <div>
      <h1>{t.intro}</h1>
      <p className="process">{t.process}</p>
    </div>
    {service && <div className="selection">
      <div className="selection-label">{t.service}</div>
      <h2 lang="en">{service.name}</h2>
    </div>}
    <div className="destinations">
      {channels.length ? <nav aria-label={t.channels}>
        {channels.map(channel => <a key={channel.url} href={channel.url} target="_blank" rel="noopener noreferrer">
          {channel.name || t.platforms[channel.platform] || channel.platform}
        </a>)}
      </nav> : <p className="availability">{t.noChannels}</p>}
    </div>
  </section>
}
