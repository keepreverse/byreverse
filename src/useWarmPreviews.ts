import { useEffect } from 'react'
import { mediaType, type Artwork } from './data/artworks'
import { mediaUrl } from './Media'

// Prepare the first grid rows and the visible home arc on direct visits to
// other sections. Do not fetch video streams or create animated image players.
export function useWarmPreviews(works: Artwork[], featured: Artwork[]) {
  useEffect(() => {
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
    if (connection?.saveData || document.hidden) return
    const images: HTMLImageElement[] = []
    const sources = new Set<string>()
    const candidates = [...featured.slice(0, 3), ...featured.slice(-2), ...works.slice(0, 4)]
    for (const asset of candidates) {
      const src = mediaType(asset) === 'image' ? asset.src : asset.poster
      if (src) sources.add(mediaUrl(src))
      if (sources.size === 7) break
    }
    function warm() {
      const mounted = new Set(Array.from(document.images, img => img.src))
      for (const src of sources) {
        if (mounted.has(src)) continue
        const image = new Image()
        image.decoding = 'async'
        image.fetchPriority = 'low'
        image.src = src
        images.push(image)
        void image.decode().catch(() => { /* Media owns the visible fallback. */ })
      }
    }
    const timer = window.setTimeout(warm, 100)
    return () => { clearTimeout(timer); images.length = 0 }
  }, [works, featured])
}
