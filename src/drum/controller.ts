import { advance, distance, drumGeometry, glide, planeAt, projectedFace, releaseVelocity, wrap, type Sample } from './physics'

type Drag = {
  pointer: number
  x: number
  y: number
  origin: number
  scale: number
  moved: boolean
  samples: Sample[]
}
type Options = {
  surface: HTMLDivElement
  stage: HTMLDivElement
  initial: number
  bufferAll: boolean
  update: (center: number, settled: boolean) => void
}

export function controlDrum({ surface, stage, initial, bufferAll, update }: Options) {
  const planes = Array.from(stage.querySelectorAll<HTMLElement>('.plane'))
  const faces = planes.map(plane => plane.querySelector<HTMLElement>('.plane-face')!)
  const shades = planes.map(plane => plane.querySelector<HTMLElement>('.plane-shade')!)
  // Some WebKit builds accept matrix3d but only render its affine part.
  const flat = window.matchMedia('(-webkit-transform-3d: 0)').matches
  const ratios = flat ? planes.map(plane => Number(plane.style.getPropertyValue('--ratio'))) : null
  const count = planes.length
  const dial = surface.parentElement?.querySelector<HTMLElement>('.dial')
  const track = dial?.querySelector<HTMLElement>('.dial-track')
  const interval = 40 // Five marks spaced 8 CSS pixels apart.
  const phone = window.matchMedia('(max-width: 559px), (max-width: 700px) and (min-height: 501px), (max-width: 1060px) and (max-aspect-ratio: 11/10)')
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
  let compact = phone.matches
  let size = 0
  let slotRatio = 0
  let enabled = false
  let current = initial
  let position = initial
  let settled = true
  let drag: Drag | undefined
  let frame = 0
  let target = initial
  let suppressClick = false
  let focusOnSettle = false
  const visible = new Set<number>()

  // Tangent faces never overlap. The camera gives us the draw order for free.
  // Keep filters, lighting gradients and React out of the per-frame loop.
  function paint() {
    const selected = wrap(Math.round(position), count)
    if (selected !== current) {
      current = selected
      if (!bufferAll) update(current, false)
    }
    if (track) track.style.transform = `translate3d(${(Math.round(position) - position) * interval}px,0,0)`
    const geometry = drumGeometry(compact)
    const limit = Math.min(geometry.limit, count / 2)
    for (const i of visible) {
      if (Math.abs(distance(i, position, count)) >= limit) {
        planes[i]!.hidden = true
        visible.delete(i)
      }
    }

    // Only the visible arc (up to three mobile / six wide faces) is visited.
    for (let slot = Math.floor(position - limit) + 1; slot < position + limit; slot++) {
      const d = slot - position
      const i = wrap(slot, count)
      const plane = planes[i]!
      const face = faces[i]!
      const shade = shades[i]!
      const p = planeAt(d, count, compact)
      if (!visible.has(i)) {
        plane.hidden = false
        visible.add(i)
      }
      if (ratios) {
        const bounds = projectedFace(p, Math.min(1, ratios[i]! / slotRatio))
        const l = 100 * bounds.insetLeft, r = 100 * bounds.insetRight
        plane.style.transform = `translate(-50%, -50%) translateX(${size * bounds.x}px) scale(${bounds.scaleX},${bounds.scaleY})`
        face.style.clipPath = p.slope === 0 ? '' : `polygon(0 ${l}%,100% ${r}%,100% ${100 - r}%,0 ${100 - l}%)`
      } else {
        plane.style.transform = `translate(-50%, -50%) translate3d(${size * p.x * p.scale}px,0,0) scale(${p.scale * p.facing},${p.scale})`
        face.style.transform = p.slope === 0 ? '' : `matrix3d(1,0,0,${p.slope / size}, 0,1,0,0, 0,0,1,0, 0,0,0,1)`
      }
      const fade = p.opacity === 1 ? '' : String(p.opacity)
      if (plane.style.opacity !== fade) plane.style.opacity = fade
      const side = d < 0 ? 'scaleX(-1)' : ''
      if (shade.style.transform !== side) shade.style.transform = side
      shade.style.opacity = String(p.falloff)
    }
  }

  function start() {
    cancelAnimationFrame(frame)
    frame = 0
    if (settled) {
      settled = false
      update(current, false)
    }
  }

  function finish() {
    frame = 0
    position = target
    paint()
    settled = true
    update(current, true)
    if (focusOnSettle) {
      planes[current]?.querySelector('a')?.focus({ preventScroll: true })
      focusOnSettle = false
    }
  }

  function settle(speed = 0, destination?: number) {
    start()
    const motion = glide(position, reduce.matches ? 0 : speed, destination)
    target = motion.target
    if (reduce.matches || position === target) return finish()
    let last = performance.now()
    let elapsed = 0
    const tick = (time: number) => {
      // A missed frame or a suspended tab must not skip multiple artworks.
      elapsed += Math.min(34, Math.max(0, time - last))
      last = time
      const next = advance(motion, elapsed / 1000)
      if (next.done || reduce.matches) return finish()
      position = next.pos
      paint()
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
  }

  function step(direction: number) {
    if (!enabled || count < 2 || drag) return
    const from = frame ? target : Math.round(position)
    settle(0, from + direction)
  }

  function down(e: PointerEvent) {
    if (!enabled || !size || drag || !e.isPrimary || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
    const hit = e.target as Element
    if (hit.closest('.playback')) return
    const onDial = e.currentTarget === dial
    suppressClick = false
    focusOnSettle = false
    if (count === 1) return
    if (frame) start()
    drag = {
      pointer: e.pointerId, x: e.clientX, y: e.clientY, origin: position,
      scale: onDial ? interval : size * .74, moved: false, samples: [{ at: e.timeStamp, pos: position }],
    }
    const owner = hit.closest('a,button') ?? surface
    owner.setPointerCapture(e.pointerId)
  }

  function move(e: PointerEvent) {
    if (!drag || drag.pointer !== e.pointerId) return
    const dx = e.clientX - drag.x
    const dy = e.clientY - drag.y
    if (!drag.moved) {
      if (e.pointerType === 'touch' && Math.abs(dy) > 1.5 * Math.abs(dx)) {
        // A vertical swipe on a locked surface must not turn into a tap.
        if (Math.abs(dy) > 10) suppressClick = true
        return
      }
      if (Math.abs(dx) < 5) return
      drag.moved = true
      suppressClick = true
      surface.classList.add('dragging')
      const owner = e.currentTarget as HTMLElement
      owner.setPointerCapture(e.pointerId)
      start()
    }
    position = drag.origin - dx / drag.scale
    drag.samples.push({ at: e.timeStamp, pos: position })
    drag.samples = drag.samples.filter(point => e.timeStamp - point.at <= 140)
    // Keep all velocity samples but paint only the most recent pointer position.
    if (!frame) frame = requestAnimationFrame(() => { frame = 0; paint() })
  }

  function release(e: PointerEvent) {
    if (!drag || drag.pointer !== e.pointerId) return
    if (e.type === 'lostpointercapture' && (e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId)) return
    const gesture = drag
    drag = undefined
    surface.classList.remove('dragging')
    if (gesture.moved || !settled) {
      const velocity = e.type === 'pointerup' ? releaseVelocity(gesture.samples, e.timeStamp) : 0
      settle(velocity)
    }
  }

  function click(e: MouseEvent) {
    if (suppressClick && e.detail > 0 && !(e.target as Element).closest('.playback')) {
      e.preventDefault()
      e.stopPropagation()
      suppressClick = false
    }
  }

  function key(e: KeyboardEvent) {
    if (!enabled || drag || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.defaultPrevented) return
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      focusOnSettle = !document.activeElement?.closest('.drum-actions')
      step(e.key === 'ArrowLeft' ? -1 : 1)
    } else if (e.key === 'Enter' && (focusOnSettle || document.activeElement === document.body ||
      document.activeElement?.id === 'content')) {
      e.preventDefault()
      if (frame) {
        cancelAnimationFrame(frame)
        finish()
      }
      planes[current]?.querySelector('a')?.click()
    }
  }

  function resize() {
    if (!enabled) return
    const { width, height } = stage.getBoundingClientRect()
    if (!width || (size === width && compact === phone.matches)) return
    size = width
    slotRatio = width / height
    compact = phone.matches
    paint()
  }
  const observer = new ResizeObserver(resize)
  const events = new AbortController()
  const opts = { signal: events.signal }
  for (const element of [surface, dial]) {
    if (!element) continue
    element.addEventListener('pointerdown', down, opts)
    element.addEventListener('pointermove', move, { ...opts, passive: true })
    element.addEventListener('pointerup', release, opts)
    element.addEventListener('pointercancel', release, opts)
    element.addEventListener('lostpointercapture', release, opts)
    element.addEventListener('click', click, { ...opts, capture: true })
    element.addEventListener('dragstart', e => e.preventDefault(), opts)
  }
  phone.addEventListener('change', resize, opts)
  planes.forEach(plane => { plane.hidden = true })

  function suspend() {
    enabled = false
    window.removeEventListener('keydown', key)
    observer.disconnect()
    cancelAnimationFrame(frame)
    frame = 0
    drag = undefined
    focusOnSettle = suppressClick = false
    surface.classList.remove('dragging')
  }
  return {
    step,
    suspend,
    resume(index?: number) {
      enabled = true
      window.addEventListener('keydown', key)
      observer.observe(stage)
      resize()
      target = index ?? current
      finish()
    },
    destroy() {
      suspend()
      events.abort()
    },
  }
}
