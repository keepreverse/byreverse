import { useEffect } from 'react'

// Nine occupied slots throughout. The code pair travels through the word,
// wraps around the two edges, then resolves in the opposite direction.
// The last frame differs from the first by one glyph, just like the other stops.
export const titleLoop = [
  'byreverse',
  'by:everse', 'by/3verse', 'by/0xerse', 'by/d37rse',
  'by/de5:se', 'by/des:9e', 'by/desi9n',
  'by/design',
  'b7/design', '87/design', '0x/design',
  'x/design0', '/design0x',
  'design/0x', 'design/87', 'design/b7',
  'design/by',
  'design/b7', 'design/83', 'design/5e', 'desig3/se',
  'desi73rse', 'des:verse', 'de/everse', 'd7reverse', '87reverse', 'b7reverse',
] as const

const holds: Partial<Record<typeof titleLoop[number], number>> = {
  byreverse: 2800,
  'by/design': 1700,
  'design/by': 1700,
  '0x/design': 340,
  'x/design0': 240,
  '/design0x': 240,
  'design/0x': 340,
}

export function useTabTitle() {
  useEffect(() => {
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
  }, [])
}
