import { artworks } from './artworks'
import { samples } from './surfaces'
import { featuredOrder, orderWorks } from './featured'

const review = import.meta.env.DEV || import.meta.env.MODE === 'review' || import.meta.env.MODE === 'pages'
const published = artworks.filter(item => item.platform !== 'discord' && !item.temporary)
// The single-file preview is a demo even if local media is added later.
const demo = import.meta.env.MODE === 'offline' || (review && !published.length)
export const works = demo ? samples : published
export const featured = orderWorks(works, featuredOrder)
