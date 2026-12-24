import type { Artwork, MediaAsset } from './artworks.ts'
import { available, channels, type Channel } from './contacts.ts'
import { orderWorks } from './featured.ts'
import { services, type ServiceId } from './services.ts'

export interface Catalogue {
  works: Artwork[]
  featured: Artwork[]
  channels: Channel[]
  services: { id: ServiceId; name: string; rub: number | null }[]
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function path(url: unknown) {
  return typeof url === 'string' && /^(?:https:\/\/[^/]+\/|\/media\/)[^\s\\]+$/i.test(url)
}

function isMedia(value: unknown): value is MediaAsset & Record<string, unknown> {
  if (!record(value) || !path(value.src) || !record(value.description)) return false
  return [value.width, value.height].every(n => typeof n === 'number' && Number.isSafeInteger(n) && n > 0) &&
    [value.description.en, value.description.ru].every(s => typeof s === 'string' && !!s.trim()) &&
    (value.poster === undefined || path(value.poster)) &&
    (value.kind === undefined || ['video', 'animated', 'image'].some(k => k === value.kind))
}

function isWork(value: unknown): value is Artwork {
  if (!record(value) || !isMedia(value)) return false
  return typeof value.id === 'string' && /^[a-z\d][a-z\d_-]*$/i.test(value.id) &&
    (value.profile === undefined || isMedia(value.profile)) &&
    (value.accent === undefined || (typeof value.accent === 'string' && /^#[\da-f]{6}$/i.test(value.accent))) &&
    (value.service === undefined || services.some(s => s.id === value.service)) &&
    (!value.platform || value.platform === 'steam') && !value.temporary
}

// Keep remote data separate from preview surfaces, especially if the catalogue is empty.
export function readCatalogue(payload: unknown): Catalogue {
  if (!record(payload) || !Array.isArray(payload.works)) throw new Error('Invalid catalogue')
  const seen = new Set<string>()
  const works = payload.works.filter(isWork).filter(work => {
    if (seen.has(work.id)) return false
    seen.add(work.id)
    return true
  })
  if (!works.length && payload.works.length) throw new Error('No valid artwork')
  const order = Array.isArray(payload.featured) ? payload.featured.filter(id => typeof id === 'string') : []
  const prices = record(payload.prices) ? payload.prices : {}
  const contacts = Array.isArray(payload.channels) ? payload.channels.filter((item): item is Channel =>
    record(item) && item.enabled === true && typeof item.url === 'string' &&
    (item.name === undefined || typeof item.name === 'string') &&
    channels.some(c => c.platform === item.platform)
  ) : channels
  return {
    works, featured: orderWorks(works, order), channels: available(contacts),
    services: services.map(service => {
      const rate = prices[service.id]
      if (rate === undefined) return service
      if (rate === null || (typeof rate === 'number' && Number.isSafeInteger(rate) && rate >= 0)) {
        return { ...service, rub: rate }
      }
      throw new Error('Invalid price for ' + service.id)
    }),
  }
}
