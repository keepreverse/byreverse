import { useEffect } from 'react'

// Slide a nine-character window along the line. Ease into the readable stops,
// then bring "by" back from the left to close the loop.
const line = 'byreverse___design___'
const width = 'byreverse'.length
const holds: Record<string, number> = {
  byreverse: 2600,
  reverse__: 650,
  ___design: 1000,
  __design_: 370,
  _design__: 370,
  design___: 1000,
  design_by: 1100,
  by_______: 700,
  __reverse: 1050,
  _yreverse: 280,
}
function slide(text: string) {
  return Array.from({ length: text.length - width + 1 }, (_, i) => text.slice(i, i + width))
}
const frames = [...slide(line), 'design__b', ...slide('design_by_______reverse'), '_yreverse']

export function useTabTitle() {
  useEffect(() => {
    const title = document.title
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let timer = 0

    function tick(index: number) {
      const frame = frames[index]!
      if (document.title !== frame) document.title = frame
      timer = window.setTimeout(() => tick((index + 1) % frames.length), holds[frame] ?? 175)
    }

    function reset() {
      clearTimeout(timer)
      if (document.title !== title) document.title = title
    }
    function sync() {
      reset()
      if (!reduced.matches && !document.hidden) tick(0)
    }
    sync()
    reduced.addEventListener('change', sync)
    document.addEventListener('visibilitychange', sync)
    return () => {
      reset()
      reduced.removeEventListener('change', sync)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [])
}
