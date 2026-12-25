import { useEffect } from 'react'

const holdMs = 1190

// Each frame has nine slots. The slash travels with "by", keeping the
// moving pair separate from the letters it uncovers on the right.
const frames: [text: string, ms: number][] = [
  ['__reverse', holdMs],
  ['_7:everse', 155], ['17/everse', 155], ['87/3verse', 155], ['0x/3verse', 155],
  ['d3/3verse', 155], ['de5:verse', 155], ['des:7erse', 155], ['desi93rse', 155],
  ['desig4/se', 155], ['desig4/5e', 155], ['design/53', 155], ['design/0x', 155],
  ['design/8x', 155], ['design/b7', 155],
  ['design/by', holdMs],

  // Hold the pair still while the rest of the line encodes.
  ['d3sign/by', 150], ['03s1gn/by', 150], ['0x51g4/by', 150], ['0x7194/by', 240],
  ['0x7194by/', 205], ['0x719by/e', 175], ['0x71by/se', 145],
  ['0x7by/rse', 135], ['0xby/erse', 145], ['0by/verse', 175], ['by/everse', 235],

  // Two unequal pulses, then only fragments of the prefix relight.
  // Leave the suffix untouched through the loop boundary.
  ['byreverse', 420], ['__reverse', 230], ['byreverse', 210],
  ['b_reverse', 85], ['__reverse', 115], ['_yreverse', 70],
  ['__reverse', 90], ['b_reverse', 60],
]
export const titleLoop = frames.map(([text]) => text)

export function useTabTitle(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return
    const title = document.title
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let timer = 0

    function tick(index: number) {
      const [frame, delay] = frames[index]!
      if (document.title !== frame) document.title = frame
      timer = window.setTimeout(() => tick((index + 1) % frames.length), delay)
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
