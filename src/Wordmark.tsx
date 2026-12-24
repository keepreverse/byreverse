import { useEffect, useRef } from 'react'
import wordmark from './assets/byreverse.svg'

const width = 404, height = 84, padX = 88, padY = 52
const hold = [7800, 3150] as const
const transition = 2100
const clamp = (v: number) => Math.max(0, Math.min(1, v))
const smooth = (v: number) => v * v * (3 - 2 * v)

// Every visible pixel belongs to a small fragment of its own letter.
// Neighbouring fragments leave at slightly different times along the wave.
function sample(ctx: CanvasRenderingContext2D) {
  const { width: w, height: h } = ctx.canvas
  const pixels = ctx.getImageData(0, 0, w, h).data
  const grains = []
  for (let y = 0; y < h; y += 3) {
    for (let x = 0; x < w; x += 3) {
      const points = []
      for (let v = y; v < y + 3 && v < h; v++) {
        for (let u = x; u < x + 3 && u < w; u++) {
          const i = (v * w + u) * 4
          if (pixels[i + 3]) points.push(i)
        }
      }
      if (!points.length) continue
      const start = .01 + .36 * (x - padX) / width + .035 * (y - padY) / height + .09 * Math.random()
      grains.push({ points, start, dx: 26 + Math.random() * 57,
        dy: Math.random() * 69 - 46, curl: 16 * Math.random() - 8 })
    }
  }
  return { pixels, grains }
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
    const dst = frame.data
    dst.fill(0)
    // Spread opacity over the four nearest pixels for subpixel motion.
    function add(i: number, alpha: number) {
      dst[i] = 241
      dst[i + 1] = 240
      dst[i + 2] = 251
      dst[i + 3] = dst[i + 3]! + alpha
    }
    for (const word of words) {
      const incoming = word !== words[index]
      const src = word.pixels
      for (const grain of word.grains) {
        const age = (time - grain.start) / .50
        const flight = clamp(incoming ? 1 - age : age)
        if (flight === 1) continue
        if (flight === 0) {
          for (const i of grain.points) {
            dst[i] = src[i]!
            dst[i + 1] = src[i + 1]!
            dst[i + 2] = src[i + 2]!
            dst[i + 3] = src[i + 3]!
          }
          continue
        }
        // Accelerate away from the original outline; arriving dust slows
        // down to zero velocity exactly at the pixels of the new word.
        const d = flight * flight * (2 - flight)
        const x = (incoming ? -1 : 1) * grain.dx * d
        const y = grain.dy * d + grain.curl * Math.sin(d * Math.PI * 2)
        const left = Math.floor(x), top = Math.floor(y)
        const fx = x - left, fy = y - top
        const offset = (top * w + left) * 4
        const opacity = 1 - smooth(flight)
        for (const i of grain.points) {
          const a = src[i + 3]! * opacity, j = i + offset
          add(j, a * (1 - fx) * (1 - fy))
          add(j + 4, a * fx * (1 - fy))
          add(j + w * 4, a * (1 - fx) * fy)
          add(j + w * 4 + 4, a * fx * fy)
        }
      }
    }
    ctx.putImageData(frame, 0, 0)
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

export function Wordmark({ paused }: { paused: boolean }) {
  const image = useRef<HTMLImageElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const logo = image.current!, layer = canvas.current!
    if (paused) {
      logo.style.opacity = ''
      layer.hidden = true
      return
    }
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
  }, [paused])
  return <span className="signature" aria-hidden="true">
    <img ref={image} draggable="false" width={width} height={height} src={wordmark} alt="byreverse"/>
    <canvas ref={canvas} hidden width={width + 2 * padX} height={height + 2 * padY}/>
  </span>
}
