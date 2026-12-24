export const services = [
  { id: 'featured', name: 'Featured Artwork Showcase', rub: 990 },
  { id: 'artwork', name: 'Artwork Showcase', rub: 1490 },
  { id: 'workshop', name: 'Workshop Showcase', rub: 1990 },
  { id: 'profile', name: 'Full Profile Design', rub: null },
] as const

export type ServiceId = (typeof services)[number]['id']

export function orderLink(service?: ServiceId) {
  return service ? '/contact?service=' + encodeURIComponent(service) : '/contact'
}
