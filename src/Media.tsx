import {
  memo, useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore,
  type CSSProperties, type ReactNode, type RefObject, type SyntheticEvent,
} from 'react'
import { Link } from 'react-router-dom'
import { mediaType, type MediaAsset } from './data/artworks'
import { useLanguage } from './i18n'
import { Icon } from './Interface'

const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
function subscribeMotion(listener: () => void) {
  motion.addEventListener('change', listener)
  return () => motion.removeEventListener('change', listener)
}
function subscribeVisibility(listener: () => void) {
  document.addEventListener('visibilitychange', listener)
  return () => document.removeEventListener('visibilitychange', listener)
}

// A buffered preview already has its source. Observe just the active player
// and unloaded tiles, never every hidden face during a drag.
function useScreen(ref: RefObject<HTMLDivElement | null>, eager: boolean, active: boolean) {
  const [visible, setVisible] = useState(false)
  const [near, setNear] = useState(eager)
  const tab = useSyncExternalStore(subscribeVisibility, () => !document.hidden)
  useEffect(() => {
    if (near || eager) return
    const preload = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) setNear(true)
    }, { rootMargin: '460px 0px' })
    preload.observe(ref.current!)
    return () => preload.disconnect()
  }, [ref, near, eager])
  useEffect(() => {
    if (!active) return
    const screen = new IntersectionObserver(([entry]) => setVisible(!!entry?.isIntersecting))
    screen.observe(ref.current!)
    return () => screen.disconnect()
  }, [ref, active])
  return { near: near || eager, visible: visible && tab }
}

type Props = {
  asset: MediaAsset
  active?: boolean
  controls?: boolean
  buffered?: boolean
  eager?: boolean
  demo?: boolean
  to?: string
  returnTo?: '/' | '/portfolio'
  tabIndex?: number
  onPresent?: (asset: MediaAsset) => void
}

// Files from public/ belong to the app's base, including on project Pages.
// Keep absolute URLs, data images and URLs already under this base intact.
export function mediaUrl(src: string) {
  const base = import.meta.env.MODE === 'offline' ? './' : import.meta.env.BASE_URL || './'
  if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(src) || src.startsWith(base)) return src
  return base + src.replace(/^(?:\.\/|\/)/, '')
}

// An animated image without a poster still needs a static frame on the drum.
// Decode it off-DOM once, copy the first frame and release the image.
function StillFrame({ src, hidden, onReady, onFail }: {
  src: string; hidden: boolean; onReady: () => void; onFail: () => void
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const image = new Image()
    const canvas = ref.current!
    image.onload = () => {
      const factor = Math.min(1, 1500 / Math.max(image.naturalWidth, image.naturalHeight))
      canvas.width = Math.round(image.naturalWidth * factor)
      canvas.height = Math.round(image.naturalHeight * factor)
      const context = canvas.getContext('2d')
      if (!context) return onFail()
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      image.onload = null
      image.onerror = null
      onReady()
    }
    image.onerror = onFail
    image.src = src
    return () => { image.onload = null; image.onerror = null }
  }, [src, onReady, onFail])
  return <canvas ref={ref} hidden={hidden}/>
}

function PreviewLink({ to, label, tabIndex, children, returnTo }: Pick<Props, 'to' | 'tabIndex' | 'returnTo'> & {
  label: string; children: ReactNode
}) {
  const { t } = useLanguage()
  if (to) return <Link draggable={false} to={to} tabIndex={tabIndex}
    state={{ returnTo }}
    className="media-frame" aria-label={t.open + ' — ' + label}>{children}</Link>
  return <div className="media-frame" role="img" aria-label={label}>{children}</div>
}

type LayerProps = {
  asset: MediaAsset
  current: boolean
  active: boolean
  playing: boolean
  video: RefObject<HTMLVideoElement | null>
  present?: (asset: MediaAsset, failed: boolean) => void
}

function Layer({ asset, current, active, playing, video, present }: LayerProps) {
  const { t } = useLanguage()
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const [noPoster, setNoPoster] = useState(false)
  const [videoReady, setVideoReady] = useState(false)
  const loaded = useCallback(() => setReady(true), [])
  const failure = useCallback(() => setFailed(true), [])
  const type = mediaType(asset)
  const src = mediaUrl(asset.src)
  const poster = !noPoster && asset.poster && type !== 'image' ? mediaUrl(asset.poster) : undefined
  function imageLoaded(event: SyntheticEvent<HTMLImageElement>) {
    const node = event.currentTarget
    // Hidden images may have finished downloading without decoding yet.
    if (node.decode) void node.decode().then(loaded, loaded)
    else loaded()
  }

  // Commit a newly decoded frame and its dimensions together, before paint.
  // If the user navigates again the abandoned layer unmounts without a commit.
  useLayoutEffect(() => {
    if (ready || (failed && !poster)) present?.(asset, failed)
  }, [asset, present, ready, failed, poster])

  return <>
    {poster && <img decoding="async" className={ready ? 'decoded' : undefined} hidden={!current} src={poster} alt="" draggable="false" onLoad={imageLoaded} onError={() => setNoPoster(true)}/>}
    {type === 'image' && !failed && <img decoding="async" className={ready ? 'decoded' : undefined} hidden={!current} src={src} alt="" draggable="false" onLoad={imageLoaded} onError={failure}/>}
    {type === 'animated' && !failed && <>
      {!poster && <StillFrame src={src} hidden={!current} onReady={loaded} onFail={failure}/>}
      {current && playing && <img src={src} alt="" draggable="false" onError={failure}/>}
    </>}
    {type === 'video' && (!poster || active) && !failed &&
      <video ref={current ? video : undefined} muted playsInline loop preload={active ? 'auto' : 'metadata'}
        src={src} poster={poster} disablePictureInPicture
        style={{ opacity: videoReady && current ? 1 : 0 }}
        onLoadStart={() => setVideoReady(false)}
        onLoadedData={() => { setVideoReady(true); loaded() }} onError={failure}/>}
    {failed && !poster && <span className="media-error">{t.unavailable}</span>}
  </>
}

export const Media = memo(function Media({ asset, active = false, controls, demo, to, returnTo, tabIndex, buffered = false, eager = false, onPresent }: Props) {
  const { t, lang } = useLanguage()
  const ref = useRef<HTMLDivElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const reduced = useSyncExternalStore(subscribeMotion, () => motion.matches)
  const { near, visible } = useScreen(ref, buffered || eager, active)
  const [shown, setShown] = useState(asset)
  const [showDemo, setShowDemo] = useState(demo)
  const [manual, setManual] = useState<{ src: string; play: boolean }>()
  const [failed, setFailed] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const present = useCallback((next: MediaAsset, error: boolean) => {
    setShown(next)
    setShowDemo(demo)
    setFailed(error)
    onPresent?.(next)
  }, [onPresent, demo])
  const type = mediaType(shown)
  const canPlay = type !== 'image' || showDemo
  const wantsPlay = active && visible && (manual?.src === shown.src ? manual.play : !reduced) && !failed
  const playing = wantsPlay && !blocked

  useLayoutEffect(() => { setBlocked(false) }, [shown.src])
  useEffect(() => { if (reduced) setManual(undefined) }, [reduced])
  useEffect(() => {
    if (!wantsPlay) setBlocked(false)
    if (type !== 'video' || !near || !video.current) return
    const node = video.current
    if (!wantsPlay) {
      node.pause()
      if (!active && !node.poster && node.readyState > 0) node.currentTime = 0
      return
    }
    let cancel = false
    node.play().catch(() => { if (!cancel) setBlocked(true) })
    return () => { cancel = true; node.pause() }
  }, [active, wantsPlay, near, type, shown.src])

  function toggle() {
    if (blocked && video.current) {
      const node = video.current
      node.play().then(() => { if (node === video.current) setBlocked(false) }).catch(() => {})
    } else {
      setManual({ src: shown.src, play: !playing })
    }
  }

  const layers = shown.src === asset.src ? [asset] : [shown, asset]
  return <div className={'media' + (showDemo ? ' demo' : '')} ref={ref}
    style={showDemo && shown.miniature?.startsWith('data:image/webp;base64,')
      ? { '--miniature': 'url("' + shown.miniature + '")' } as CSSProperties : undefined}
    data-running={playing && canPlay ? true : undefined}
    onPointerMove={event => {
      if (event.pointerType !== 'mouse' || event.buttons || !to || (buffered && !active)) return
      const box = event.currentTarget.getBoundingClientRect()
      event.currentTarget.style.setProperty('--mx', (event.clientX - box.x) / box.width * 100 + '%')
      event.currentTarget.style.setProperty('--my', (event.clientY - box.y) / box.height * 100 + '%')
    }}>
    <PreviewLink returnTo={returnTo} to={to} label={shown.description[lang]} tabIndex={tabIndex}>
      {near && <>
        {layers.map(item => <Layer key={item.src} asset={item} active={active} playing={playing}
          video={video} current={item.src === shown.src}
          present={item.src === asset.src ? present : undefined}/>)}
        {showDemo && !failed && <span className="bloom"/>}
      </>}
    </PreviewLink>
    {canPlay && !failed && (controls || blocked) && <button className="playback" onClick={toggle}
      aria-label={playing ? t.pause : t.play}><Icon name={playing ? 'pause' : 'play'}/></button>}
  </div>
})
