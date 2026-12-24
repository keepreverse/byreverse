import { useEffect } from 'react'

// Decode from the left while the tail of "reverse" is still visible.
// The cipher reaches the far edge before "by" resolves there.
export const titleLoop = [
  '__reverse',
  '_7:everse', '17/everse', '87/3verse', '0x/3verse',
  'd3/3verse', 'de5:verse', 'des:7erse', 'desi93rse',
  'desig4/se', 'desig4/5e', 'design/53', 'design/0x',
  'design/8x', 'design/b7',
  'design/by',
  'design/b7', 'design/83', 'design/5e', 'desig3/se',
  'desi73rse', 'des:verse', 'de/everse', 'd0/everse', 'd0reverse', '10reverse', '_0reverse',
] as const

const holds: Partial<Record<typeof titleLoop[number], number>> = {
  __reverse: 2800,
  'design/by': 1700,
}

export function useTabTitle(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return
    const title = document.title
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let timer = 0

    function tick(index: number) {
      const frame = titleLoop[index]!
      if (document.title !== frame) document.title = frame
      timer = window.setTimeout(() => tick((index + 1) % titleLoop.length), holds[frame] ?? 155)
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
  }, [enabled])
}
