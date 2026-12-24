import { useEffect } from 'react'

// Keep native scrolling and inertia. Only the visual response at the bottom
// is custom, so the scroll position itself never needs to be corrected.
export function useEdgeSpring(page: string) {
  useEffect(() => {
    if (page !== 'portfolio' && page !== 'pricing' && page !== 'detail') return
    const media = matchMedia('(pointer: coarse) and (prefers-reduced-motion: no-preference)')
    if (!CSS.supports('overscroll-behavior-y', 'none')) return
    const surfaces = document.querySelectorAll<HTMLElement>('#content, .footer')
    let startY = 0, startX = 0, started = 0, tracking = false
    let deadline = 0, lift = 0
    let animations: Animation[] = []

    function checkEdge() {
      if (!deadline || performance.now() > deadline) return
      const root = document.documentElement
      const end = root.scrollHeight - root.clientHeight
      if (end < 2 || window.scrollY < end - 1) return
      deadline = 0
      if (!media.matches || animations.some(a => a.playState === 'running')) return
      animations = Array.from(surfaces, el => el.animate([
        { transform: 'translateY(0)', easing: 'cubic-bezier(.15,.55,.35,1)' },
        { transform: 'translateY(-' + lift + 'px)', offset: .26, easing: 'cubic-bezier(.28,0,.24,1)' },
        { transform: 'translateY(0)' },
      ], { duration: 440 }))
    }

    function start(event: TouchEvent) {
      deadline = 0
      tracking = event.touches.length === 1 && media.matches
      if (!tracking) return
      startX = event.touches[0]!.clientX
      startY = event.touches[0]!.clientY
      started = event.timeStamp
    }
    function release(event: TouchEvent) {
      if (!tracking) return
      tracking = false
      const finger = event.changedTouches[0]!
      const distance = startY - finger.clientY
      if (distance < 18 || distance < Math.abs(startX - finger.clientX)) return
      const speed = distance / Math.max(50, event.timeStamp - started)
      lift = Math.min(20, 5 + speed * 7)
      // One release can reach the edge immediately or during momentum.
      deadline = performance.now() + 1000
      checkEdge()
    }
    const controller = new AbortController()
    const options = { passive: true, signal: controller.signal }
    window.addEventListener('touchstart', start, options)
    window.addEventListener('touchend', release, options)
    window.addEventListener('scroll', checkEdge, options)
    return () => {
      controller.abort()
      animations.forEach(a => a.cancel())
    }
  }, [page])
}
