import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readCatalogue } from '../src/data/backend.ts'
import { samples } from '../src/data/surfaces.ts'

const first = { id: 'one', src: '/media/a.webp', width: 614, height: 900, description: { en: 'One', ru: 'Один' } }
const second = { ...first, id: 'two', src: 'https://cdn.example.org/two.mp4', accent: '#10CCaa', profile: first }

test('a remote catalogue orders featured artwork without changing the gallery', () => {
  const data = readCatalogue({ works: [first, second, first], featured: ['two'], prices: { artwork: 2050, featured: null } })
  assert.deepEqual(data.works, [first, second])
  assert.deepEqual(data.featured, [second, first])
  assert.deepEqual(data.services.map(s => s.rub), [null, 2050, 1990, null])
})

test('temporary entries, malformed media, unsafe links and non-Steam entries cannot leak', () => {
  const link = { platform: 'forum', enabled: true, url: 'https://example.org/thread' }
  const channels = [link, { ...link, enabled: 'true' }, { ...link, url: 'javascript:alert(1)' }, { ...link, platform: 'missing' }]
  const data = readCatalogue({ works: [
    first, { ...second, platform: 'discord' }, { ...second, temporary: true }, { ...second, id: '../' },
    { ...second, src: 'data:text/html,test' }, { ...second, height: 0 }, { ...second, description: {} },
    { ...second, profile: { ...first, width: -1 } },
  ], channels })
  assert.deepEqual(data.works, [first])
  assert.deepEqual(data.channels, [link])
})

test('empty data is different from a bad response', () => {
  assert.deepEqual(readCatalogue({ works: [] }).works, [])
  for (const payload of [null, {}, { works: {} }, { works: [false] }, { works: [first], prices: { profile: -1 } }]) {
    assert.throws(() => readCatalogue(payload))
  }
})

test('the preview collection covers both ends of the supported aspect ratios', () => {
  assert.ok(samples.every(item => item.width === 614 && item.height >= 700 && item.height <= 900))
  assert.equal(Math.max(...samples.map(item => item.height)), 900)
  assert.equal(Math.min(...samples.map(item => item.height)), 700)
})
