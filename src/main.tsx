import { lazy, Suspense, useState, memo, StrictMode, useLayoutEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  createBrowserRouter, createHashRouter, RouterProvider, Link, NavLink, ScrollRestoration,
  matchPath, useLocation, useNavigationType,
} from 'react-router-dom'
import '@fontsource-variable/unbounded'
import '@fontsource-variable/manrope'
import { Atmosphere } from './Atmosphere'
import { LanguageProvider, useLanguage } from './i18n'
import { Contact, Home, Gallery, PortfolioDetail, Pricing } from './Pages'
import { Empty } from './Interface'
import { CatalogueProvider, useCatalogue } from './CatalogueProvider'
import { useWarmPreviews } from './useWarmPreviews'
import { useTabTitle } from './useTabTitle'
import { Wordmark } from './Wordmark'
import './styles.css'

const query = new URLSearchParams(location.search)
const cssProbe = query.get('scroll') === '3' && /\/portfolio\/?$/.test(location.pathname)
const probe = cssProbe || query.get('scroll') === '2' && /\/(portfolio|pricing)\/?$/.test(location.pathname)
const probePath = probe ? query.get('steps') ?? '' : ''
const ScrollTest = !import.meta.env.SSR && query.get('scroll') === '1'
  ? lazy(() => import('./ScrollTest')) : null

const routes = [
  ['/', 'home'], ['/portfolio', 'portfolio'], ['/pricing', 'pricing'], ['/contact', 'contact'],
] as const

const Header = memo(function Header({ staticLogo }: { staticLogo: boolean }) {
  const { t, lang, change } = useLanguage()
  const next = lang === 'en' ? 'ru' : 'en'
  const bar = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    if (probe && probePath === 'pj') return
    const header = bar.current!
    // Even a single large scroll event starts the same time-based crossfade.
    // No layout reads, scroll-distance ramp, route resets or debounce timer.
    const sync = () => header.toggleAttribute('data-scrolled', window.scrollY > 0)
    window.addEventListener('scroll', sync, { passive: true })
    window.addEventListener('pageshow', sync)
    sync()
    return () => {
      window.removeEventListener('scroll', sync)
      window.removeEventListener('pageshow', sync)
    }
  }, [])
  return <header className="header" ref={bar}>
    <a className="sr-only skip" href="#content" onClick={event => {
      event.preventDefault()
      document.getElementById('content')?.focus()
    }}>{t.skip}</a>
    <Link className="brand" to="/" aria-label={'byreverse — ' + t.home} draggable={false}>
      <Wordmark paused={staticLogo}/>
    </Link>
    <nav aria-label={t.nav}>{routes.map(([path, label]) =>
      <NavLink key={path} to={path}>{t[label]}</NavLink>
    )}</nav>
    <div className="languages">
      <button onClick={() => change(next)} aria-label={t.switchLanguage} lang={next} title={t.switchLanguage}>
        <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.45">
          <circle cx="10" cy="10" r="8"/><ellipse cx="10" cy="10" rx="3.5" ry="8"/><path d="M2 10h16"/>
        </svg>
        {next}
      </button>
    </div>
  </header>
})

type Page = typeof routes[number][1] | 'detail' | 'unknown'

// Preserve the two expensive surfaces after first use. Entering a detail URL
// directly does not fetch the gallery or spin up the carousel. The viewer is
// deliberately released on exit, including video resources and key listeners.
function Content({ page, id, entry, hideMedia }: { hideMedia: boolean; page: Page; id?: string; entry: string }) {
  const visited = useRef(new Set<Page>())
  const { works, featured } = useCatalogue()
  useWarmPreviews(works, featured)
  const { t } = useLanguage()
  useLayoutEffect(() => { visited.current.add(page) }, [page])
  return <>
    {(page === 'home' || visited.current.has('home')) &&
      <Home entry={page === 'home' ? entry : null}/>}
    {(page === 'portfolio' || visited.current.has('portfolio')) &&
      <Gallery hideMedia={hideMedia} suspended={page !== 'portfolio'}/>}
    {page === 'detail' && id && <PortfolioDetail id={id}/>}
    {page === 'pricing' && <Pricing/>}
    {page === 'contact' && <Contact/>}
    {page === 'unknown' && <Empty text={t.notFound}/>}
  </>
}

function Layout() {
  const [off, setOff] = useState<string[]>(probe ? ['title','logo','bg','media'] : [])
  useTabTitle(!off.includes('title'))
  const { pathname, key } = useLocation()
  const type = useNavigationType()
  const detail = matchPath('/portfolio/:id', pathname)
  const page: Page = detail ? 'detail' :
    routes.find(([path]) => matchPath(path, pathname))?.[1] ?? 'unknown'
  const last = useRef<Page>(page)
  useLayoutEffect(() => {
    const withinViewer = page === 'detail' && last.current === 'detail'
    last.current = page
    if (!withinViewer && type !== 'POP') document.getElementById('content')?.focus({ preventScroll: true })
  }, [type, key, page])

  return <>
    {!off.includes('bg') && <Atmosphere/>}
    {probe && (cssProbe || !['p', 'pj'].includes(probePath))
      ? <div id="probe-space" style={{ height: 'calc(var(--bar) + var(--top))' }}/>
      : <Header staticLogo={off.includes('logo')}/>}
    <main data-route={page} id="content" className={page === 'home' ? 'home' : 'page'} tabIndex={-1}>
      <CatalogueProvider><Content hideMedia={off.includes('media')} page={page} id={detail?.params.id} entry={key}/></CatalogueProvider>
    </main>
    <footer className="footer">© {new Date().getFullYear()} <span lang="en">made by reverse</span></footer>
    {(!probe || probePath !== 'jp') &&
      <ScrollRestoration storageKey={probe ? 'probe-scroll' : undefined}/>}
    {ScrollTest && <Suspense fallback={null}><ScrollTest off={off} change={setOff} route={page}/></Suspense>}
  </>
}

const offline = import.meta.env.MODE === 'offline'
const createRouter = offline ? createHashRouter : createBrowserRouter
const router = createRouter([{ path: '*', element: <Layout/> }], {
  basename: offline ? '/' : import.meta.env.BASE_URL.replace(/\/$/, '') || '/',
})

const root = createRoot(document.getElementById('root')!)
// Keep the viewer's keyboard handler in sync with the URL from the first click.
root.render(<StrictMode>
  <LanguageProvider><RouterProvider router={router} useTransitions={false}/></LanguageProvider>
</StrictMode>)

if (probe) {
  import('./scrollProbe').then(({ startProbe }) => startProbe(probePath, () => {
    root.unmount()
    router.dispose()
  }, cssProbe))
}
