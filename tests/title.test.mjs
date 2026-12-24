import test from 'node:test'
import assert from 'node:assert/strict'
import { titleLoop } from '../src/useTabTitle.ts'

test('tab title closes its cipher loop without a blank or a reset frame', () => {
  assert.equal(titleLoop[0], '__reverse')
  assert.ok(titleLoop.includes('design/by'))
  for (const [i, title] of titleLoop.entries()) {
    const next = titleLoop[(i + 1) % titleLoop.length]
    assert.match(title, /^[a-z0-9/:_]{9}$/)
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
