import type { Artwork } from './artworks'

// Optional priority list. Unlisted Steam works follow in catalogue order.
export const featuredOrder: string[] = []

export function orderWorks(works: Artwork[], priority: string[]): Artwork[] {
  const rank = new Map(priority.map((id, i) => [id, i]))
  return [...works].sort((a, b) => (rank.get(a.id) ?? Infinity) - (rank.get(b.id) ?? Infinity))
}
