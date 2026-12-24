import { useEffect } from 'react'

// Sweep two glyphs across "reverse". Pairs have similar widths to the
// letters they replace to keep the rest of the tab label in place.
const glyphs = ['y/', 't3', '0x', 'z3', '0/', 't5', 'z3', '0']
const stepMs = 90
const pauseMs = 4400

export function useTabTitle() {
  useEffect(() => {
    const title = document.title
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let timer = 0

    function tick(index = 0) {
      const pair = glyphs[index]
      if (!pair) {
        document.title = title
        timer = window.setTimeout(tick, pauseMs)
        return
      }
      const start = index + 1
      document.title = title.slice(0, start) + pair + title.slice(start + pair.length)
      timer = window.setTimeout(() => tick(index + 1), stepMs)
    }

    function reset() {
      clearTimeout(timer)
      if (document.title !== title) document.title = title
    }
    function sync() {
      reset()
      if (!reduced.matches && !document.hidden) timer = window.setTimeout(tick, pauseMs)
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
