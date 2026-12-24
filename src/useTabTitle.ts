import { useEffect } from 'react'

// Keep the brand readable even when the browser truncates the tab.
const frames: [string, number][] = [
  ['', 7800],
  [' ·', 340], [' ✧', 300], [' ✦', 260],
  [' ✦ design', 650], [' ✧ design', 500], [' · design', 2000],
  [' ✧ design', 300], [' ✦', 260], [' ✧', 300], [' ·', 340],
]

export function useTabTitle() {
  useEffect(() => {
    const title = document.title
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let timer = 0
    function show(index: number) {
      const [suffix, delay] = frames[index]!
      document.title = title + suffix
      timer = window.setTimeout(() => show((index + 1) % frames.length), delay)
    }
    function reset() {
      clearTimeout(timer)
      document.title = title
    }
    function sync() {
      reset()
      if (!reduced.matches && !document.hidden) show(0)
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
