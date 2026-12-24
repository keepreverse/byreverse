import { test } from 'node:test'
import assert from 'node:assert/strict'
import { available, channels } from '../src/data/contacts.ts'
import { mediaType } from '../src/data/artworks.ts'
import { orderWorks } from '../src/data/featured.ts'
import { orderLink, services } from '../src/data/services.ts'
import { samples } from '../src/data/surfaces.ts'

test('ten unique review-only entries and a separate featured order', () => {
  assert.equal(new Set(samples.map(w => w.id)).size, 10)
  assert.ok(samples.every(w => w.temporary && w.width && w.height && w.description.en && w.description.ru))
  const prior = orderWorks(samples, [samples[3].id, samples[1].id])
  assert.deepEqual(prior.slice(0, 3), [samples[3], samples[1], samples[0]])
})

test('media without optional fields and explicit override', () => {
  for (const [file, type] of [['a.jpg','image'], ['b.GIF','animated'], ['c.webp','animated'],
      ['d.mp4?v=3','video'], ['e.webm#t=0.1','video']]) {
    assert.equal(mediaType({ src: file }), type)
  }
  assert.equal(mediaType({ src: 'a.webp', kind: 'image' }), 'image')
})

test('all pricing routes preserve selection', () => {
  for (const service of services) {
    assert.equal(orderLink(service.id), '/contact?service=' + service.id)
    assert.equal(orderLink(service.id, 'a/b'), '/contact?service=' + service.id)
  }
  assert.equal(orderLink(), '/contact')
  assert.equal(orderLink(undefined, 'x'), '/contact')
})

test('only enabled, configured HTTPS channels appear', () => {
  const entry = { enabled: true, platform: 'forum', url: 'https://example.org/post/1' }
  const invalid = ['', 'text', 'http://example.org/path', 'https://', 'javascript:void(0)']
  assert.deepEqual(available([entry, { ...entry, enabled: false }, ...invalid.map(url => ({ ...entry, url }))]), [entry])
  assert.equal(available(channels).length, channels.filter(c => c.enabled && c.url).length)
})
