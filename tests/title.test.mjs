import test from 'node:test'
import assert from 'node:assert/strict'
import { titleLoop } from '../src/useTabTitle.ts'

test('tab title closes its cipher loop without a blank or a reset frame', () => {
  assert.equal(titleLoop[0], 'byreverse')
  assert.ok(titleLoop.includes('by/design'))
  assert.ok(titleLoop.includes('design/by'))
  for (const [i, title] of titleLoop.entries()) {
    const next = titleLoop[(i + 1) % titleLoop.length]
    assert.match(title, /^[a-z0-9/:]{9}$/)
    assert.notEqual(title, next)
  }
  assert.equal([...titleLoop.at(-1)].filter((c, i) => c !== titleLoop[0][i]).length, 1)
})
