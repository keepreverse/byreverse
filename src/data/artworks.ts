import type { ServiceId } from './services'

export type Text = { en: string; ru: string }
export type MediaAsset = {
  src: string
  width: number
  height: number
  kind?: 'image' | 'animated' | 'video'
  poster?: string
  miniature?: string
  description: Text
}
export type Artwork = MediaAsset & {
  id: string
  platform?: 'steam' | 'discord'
  service?: ServiceId
  accent?: string
  profile?: MediaAsset
  temporary?: boolean
}

// One entry per complete showcase.
export const artworks: Artwork[] = []

export function mediaType(asset: MediaAsset) {
  if (asset.kind) return asset.kind
  const path = asset.src.split(/[?#]/)[0]!
  if (/\.(mp4|webm)$/i.test(path)) return 'video'
  if (/\.(gif|webp)$/i.test(path)) return 'animated'
  return 'image'
}
