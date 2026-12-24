import { useEffect, useRef } from 'react'
import wordmark from './assets/byreverse.svg'

const width = 404, height = 84, padX = 48, padY = 40
const hold = [3900, 2100] as const
const transition = 1650
const clamp = (v: number) => Math.max(0, Math.min(1, v))
const smooth = (v: number) => v * v * (3 - 2 * v)

// Sample the actual outlines once. A slightly irregular front moves left to
// right through both words, with the new letters settling behind the old.
function sample(ctx: CanvasRenderingContext2D) {
  const { width: w, height: h } = ctx.canvas
  const pixels = ctx.getImageData(0, 0, w, h).data
  const ink = [], dust = []
  for (let i = 0; i < pixels.length; i += 4) {
    if (!pixels[i + 3]) continue
    const x = i / 4 % w, y = Math.floor(i / 4 / w)
    const start = .56 * (x - padX) / width + .05 * (y - padY) / height + .09 * Math.random()
    ink.push({ i, start })
    if (Math.random() < .13) {
      dust.push({ x, y, start, dx: 21 + Math.random() * 64, dy: Math.random() * 53 - 36,
        size: 1 + Math.random() * 2.8, curl: 10 * Math.random() - 5 })
    }
  }
  return { pixels, ink, dust }
}

function animate(ctx: CanvasRenderingContext2D, logo: HTMLImageElement) {
  const { width: w, height: h } = ctx.canvas
  ctx.clearRect(0, 0, w, h)
  ctx.drawImage(logo, padX, padY, width, height)
  const name = sample(ctx)
  ctx.clearRect(0, 0, w, h)
  ctx.save()
  ctx.translate(w / 2, h / 2)
  ctx.transform(1, 0, -.176, 1, 0, 0)
  ctx.fillStyle = '#f5f5fb'
  ctx.font = '760 66px "Unbounded Variable"'
  ctx.textAlign = 'center'
  ctx.fillText('design', 0, 18)
  ctx.restore()
  const design = sample(ctx)
  const frame = ctx.createImageData(w, h)
  const words = [name, design] as const
  let timer = 0, raf = 0

  function paint(index: 0 | 1, time: number) {
    frame.data.fill(0)
    for (const word of words) {
      const incoming = word !== words[index]
      const src = word.pixels, dst = frame.data
      for (const { i, start } of word.ink) {
        const t = time - start
        const opacity = smooth(clamp(incoming ? (t - .16) / .14 : 1 - t / .14))
        if (!opacity) continue
        dst[i] = src[i]!
        dst[i + 1] = src[i + 1]!
        dst[i + 2] = src[i + 2]!
        dst[i + 3] = src[i + 3]! * opacity
      }
    }
    ctx.putImageData(frame, 0, 0)
    ctx.fillStyle = '#e5e3fc'
    for (const word of words) {
      const incoming = word !== words[index]
      for (const p of word.dust) {
        const age = (time - p.start) / .30
        if (age <= 0 || age >= 1) continue
        const distance = incoming ? age - 1 : age
        const size = p.size * (1 - .7 * Math.abs(distance))
        ctx.globalAlpha = .85 * Math.sin(Math.PI * age)
        ctx.fillRect(p.x + p.dx * distance, p.y + p.dy * distance + p.curl * Math.sin(age * 6.28), size, size)
      }
    }
    ctx.globalAlpha = 1
  }

  function rest(index: 0 | 1) {
    paint(index, 0)
    timer = window.setTimeout(() => {
      const start = performance.now()
      function tick(now: number) {
        const t = clamp((now - start) / transition)
        if (t >= 1) return rest(index === 0 ? 1 : 0)
        paint(index, t)
        raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
    }, hold[index])
  }
  rest(0)
  return () => { clearTimeout(timer); cancelAnimationFrame(raf) }
}

export function Wordmark() {
  const image = useRef<HTMLImageElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const logo = image.current!, layer = canvas.current!
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    let stop: (() => void) | undefined
    let disposed = false
    function sync() {
      stop?.()
      layer.hidden = true
      logo.style.opacity = ''
      if (motion.matches || document.hidden) return
      const ctx = layer.getContext('2d', { willReadFrequently: true })
      if (!ctx) return
      stop = animate(ctx, logo)
      layer.hidden = false
      logo.style.opacity = '0'
    }
    Promise.all([logo.decode(), document.fonts.load('760 66px "Unbounded Variable"', 'design')]).then(() => {
      if (disposed) return
      sync()
      motion.addEventListener('change', sync)
      document.addEventListener('visibilitychange', sync)
    }).catch(() => { /* Keep the original SVG if a resource is unavailable. */ })
    return () => {
      disposed = true
      stop?.()
      motion.removeEventListener('change', sync)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [])
  return <span className="signature" aria-hidden="true">
    <img ref={image} draggable="false" width={width} height={height} src={wordmark} alt="byreverse"/>
    <canvas ref={canvas} hidden width={width + 2 * padX} height={height + 2 * padY}/>
  </span>
}
