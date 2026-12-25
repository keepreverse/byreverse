import test from 'node:test'
import assert from 'node:assert/strict'
import { titleLoop } from '../src/useTabTitle.ts'

test('tab title closes its cipher loop without a blank or a reset frame', () => {
  assert.equal(titleLoop[0], '__reverse')
  assert.ok(titleLoop.includes('design/by'))
  for (const [i, title] of titleLoop.entries()) {
    const next = titleLoop[(i + 1) % titleLoop.length]
    assert.match(title, /^[a-z0-9_/:]{9}$/)
    assert.ok(!title.includes('byreverse'))
    if (title.includes('reverse')) assert.equal(title, '__reverse')
    assert.notEqual(title, next)
  }
  assert.equal([...titleLoop.at(-1)].filter((c, i) => c !== titleLoop[0][i]).length, 1)
})

test('the cipher reveals design on the left before by resolves on the right', () => {
  const end = titleLoop.indexOf('design/by')
  const transition = titleLoop.slice(1, end)
  assert.ok(transition.every(frame => !frame.endsWith('design') && !frame.endsWith('by')))
  const encoded = transition.findIndex(frame => /^[0-9x]{2}/.test(frame))
  const reveal = transition.findIndex(frame => frame.startsWith('d'))
  assert.ok(encoded >= 0 && encoded < reveal)
  assert.ok(transition[reveal].endsWith('verse'))
  for (const [i, prefix] of ['d', 'de', 'des', 'desi', 'desig'].entries()) {
    assert.ok(transition[reveal + i].startsWith(prefix))
  }
  assert.ok(transition.some(frame => /^design\/[0-9x]{2}$/.test(frame)))
})

test('by crosses all eight positions before a brief echo and release', () => {
  const back = titleLoop.slice(titleLoop.indexOf('design/by'))
  const start = back.findIndex(frame => frame.endsWith('by/'))
  assert.ok(start > 0 && back.slice(0, start).every(frame => frame.endsWith('/by')))
  assert.match(back[start - 1], /^[0-9x]{6}\/by$/)
  assert.deepEqual(back.slice(start, start + 7).map(frame => frame.indexOf('by/')), [6, 5, 4, 3, 2, 1, 0])
  assert.deepEqual(back.slice(-3).map(frame => frame.includes('by')), [false, true, false])
})
