import { useEffect } from 'react'

// On iOS a fast flick can reach the bottom while the toolbar is still
// retracting. Suppress the native stretch for that overlap only. Never
// cancel a touch, move the document, or override the top-edge gesture.
export function useSafariToolbar(enabled: boolean) {
  useEffect(() => {
    const viewport = window.visualViewport
    if (!enabled || !viewport || !CSS.supports('-webkit-touch-callout', 'none') ||
        !CSS.supports('height', '100lvh') || !CSS.supports('overscroll-behavior-y', 'none')) return

    const root = document.documentElement
    // This fixed backdrop already spans 100lvh, the height with bars hidden.
    const backdrop = document.querySelector<HTMLElement>('.atmosphere')!
    let previous = window.scrollY
    let timer = 0

    function release() {
      window.clearTimeout(timer)
      timer = 0
      root.removeAttribute('data-toolbar-moving')
    }

    function onTouchStart() {
      previous = window.scrollY
      if (timer) release()
    }

    const onScroll = () => {
      const y = window.scrollY
      const from = previous
      previous = y
      if (y <= 0 || viewport.scale !== 1) {
        if (timer) release()
        return
      }
      if (y <= from) return
      const full = backdrop.offsetHeight
      const height = viewport.height
      if (height >= full - 2) return
      // Safari can defer the viewport resize event until after the fling.
      // Arm before the old scroll limit and let it expire after the bar settles.
      const bottom = root.scrollHeight - height
      if (from >= bottom - 1 || bottom - y > full) return
      if (!timer) root.setAttribute('data-toolbar-moving', '')
      window.clearTimeout(timer)
      timer = window.setTimeout(release, 400)
    }

    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('scroll', onScroll)
      release()
    }
  }, [enabled])
}
