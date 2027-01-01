import { useLayoutEffect, useRef, useState } from 'react'
import type { Artwork } from '../data/artworks'
import { useLanguage } from '../i18n'
import { AllWorks, artworkPath, Headline, ratioStyle } from '../Interface'
import { Media } from '../Media'
import { distance } from './physics'
import { controlDrum } from './controller'

// Store the last stop on this particular Home entry. Back can restore it even
// after a hard reload of the artwork page, without adding a route per rotation.

export function Drum({ works, entry }: { works: Artwork[]; entry: string | null }) {
  const { t, lang } = useLanguage()
  const key = useRef(entry)
  // Keep the small, local preview set decoded. Remote catalogues retain a
  // bounded seven-item buffer irrespective of collection length.
  const bufferAll = works.length <= 12 && works.every(w => w.temporary)
  const surface = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const controller = useRef<ReturnType<typeof controlDrum> | null>(null)
  const [initial] = useState(() => Math.max(0, works.findIndex(w => w.id === history.state?.reverseArtwork)))
  const [{ center, settled }, setWindow] = useState({ center: initial, settled: true })

  useLayoutEffect(() => {
    const instance = controlDrum({
      surface: surface.current!, stage: stage.current!, initial,
      bufferAll,
      update(center, settled) {
        if (settled && key.current && (history.state?.key ?? 'default') === key.current &&
            history.state?.reverseArtwork !== works[center]!.id) {
          history.replaceState({ ...history.state, reverseArtwork: works[center]!.id }, '')
        }
        setWindow(old => old.center === center && old.settled === settled ? old : { center, settled })
      },
    })
    controller.current = instance
    return () => instance.destroy()
  }, [initial, works, bufferAll])

  useLayoutEffect(() => {
    key.current = entry
    const instance = controller.current!
    if (!entry) return instance.suspend()
    const index = works.findIndex(w => w.id === history.state?.reverseArtwork)
    instance.resume(index >= 0 ? index : undefined)
    return instance.suspend
  }, [entry, works])

  const multiple = works.length > 1
  return <section className="showcase" hidden={!entry} inert={!entry} aria-label={t.featured} aria-describedby="instructions">
    <Headline/>
    <span id="instructions" className="sr-only">{multiple ? t.drag : ''}</span>
    <div className="drum" ref={surface}>
      <div className="stage" ref={stage}>
        {works.map((work, i) => {
          const active = !!entry && i === center && settled
          return <div key={work.id} className="plane" style={ratioStyle(work)}
            data-selected={active || undefined} data-id={work.id}>
            <div className="plane-face">
              {(bufferAll || Math.abs(distance(i, center, works.length)) <= 3) &&
                <Media asset={work} demo={work.temporary} active={active} controls={active} buffered
                  to={artworkPath(work.id)} returnTo="/" tabIndex={i === center ? 0 : -1}/>}
              <span aria-hidden="true" className="plane-shade"/>
            </div>
          </div>
        })}
      </div>
    </div>
    <div className="drum-actions">
      {multiple && <div className="dial">
        <div className="dial-window" aria-hidden="true">
          <div className="dial-track">
            {Array.from({ length: 41 }, (_, i) => <i key={i}/>)}
          </div>
        </div>
        <button onClick={() => controller.current?.step(-1)} aria-label={t.previous} title={t.previous.toUpperCase()}/>
        <button onClick={() => controller.current?.step(1)} aria-label={t.next} title={t.next.toUpperCase()}/>
      </div>}
      <AllWorks/>
    </div>
    <span className="sr-only" role="status">{settled && works[center]!.description[lang]}</span>
  </section>
}
