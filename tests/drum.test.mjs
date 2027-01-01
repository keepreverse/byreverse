import test from 'node:test'
import assert from 'node:assert/strict'
import { wrap, drumGeometry, planeAt, projectedFace, distance, releaseVelocity, advance, glide, accentAt } from '../src/drum/physics.ts'

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, `${a} ≠ ${b}`)

test('visibility, small collections, seam and fixed spacing', () => {
  for (const n of [1, 2, 3, 4, 5, 6, 10, 20, 50]) {
    for (const phone of [true, false]) {
      for (let center = -n; center <= n; center++) {
        const offsets = Array.from({ length: n }, (_, i) => distance(i, center, n))
          .filter(d => planeAt(d, n, phone).opacity > 0)
          .sort((a, b) => a - b)
        const max = Math.min(phone ? 1 : 2, Math.floor((n - 1) / 2))
        assert.deepEqual(offsets, Array.from({ length: max * 2 + 1 }, (_, i) => i - max))
        for (const d of offsets) {
          near(planeAt(d, n, phone).x, planeAt(d, 10, phone).x)
          assert.equal(wrap(center + d, n), wrap(center + n + d, n))
        }
      }
      for (let j = -50; j <= 50; j++) {
        const pos = j / 50
        for (let i = 0; i < n; i++) {
          const left = planeAt(distance(i, pos, n), n, phone)
          const right = planeAt(distance(i, n + pos, n), n, phone)
          near(left.opacity, right.opacity)
          if (left.opacity > .001) near(left.x, right.x)
        }
      }
    }
  }
})

// Project a point on a panel through the common camera. Local x ranges
// from -0.5 to +0.5 in artwork units.
function project(delta, x, phone) {
  const p = planeAt(delta, 10, phone)
  const { perspective } = drumGeometry(phone)
  const scale = perspective / (perspective - p.z + x * Math.sin(p.yaw))
  return { x: (p.x + x * Math.cos(p.yaw)) * scale, height: scale }
}

test('panels rotate around one axis and disappear exactly edge-on', () => {
  for (const phone of [true, false]) {
    const { radius, limit } = drumGeometry(phone)
    for (let i = 0; i <= 100; i++) {
      const delta = i * limit / 100
      const p = planeAt(delta, 10, phone)
      const mirror = planeAt(-delta, 10, phone)
      near(p.x, -mirror.x)
      near(p.yaw, -mirror.yaw)
      near(p.z, mirror.z)
      near(Math.hypot(p.x, radius + p.z), radius)
      near(p.x * Math.cos(p.yaw) - (radius + p.z) * Math.sin(p.yaw), 0)
    }
    near(project(limit, .5, phone).x, project(limit, -.5, phone).x)
    near(planeAt(limit, 10, phone).opacity, 0)
    near(planeAt(0, 10, phone).falloff, 0)
  }
})

test('neighboring edges stay close without overlap throughout a drag', () => {
  for (const phone of [true, false]) {
    const { limit } = drumGeometry(phone)
    for (let i = 0; i <= 200; i++) {
      const d = -limit + i / 200 * (2 * limit - 1)
      const rightEdge = project(d, .5, phone)
      const leftEdge = project(d + 1, -.5, phone)
      const gap = leftEdge.x - rightEdge.x
      assert.ok(gap > 0 && gap < .05, 'gap ' + gap)
      assert.ok(Math.abs(rightEdge.height - leftEdge.height) < .025)
    }
    const inner = project(1, -.5, phone)
    const outer = project(1, .5, phone)
    assert.ok(inner.height > .98 && outer.height < (phone ? .7 : .88))
    assert.ok(outer.x - inner.x > (phone ? .31 : .72))
  }
})

test('flat projection matches the camera at all four corners, including narrow artwork', () => {
  for (const phone of [true, false]) {
    const { limit } = drumGeometry(phone)
    for (let i = -100; i <= 100; i++) {
      const d = limit * i / 100
      for (const width of [1, 614 / 900 / .75, .6]) {
        const face = projectedFace(planeAt(d, 10, phone), width)
        const left = project(d, -width / 2, phone)
        const right = project(d, width / 2, phone)
        near(face.x - face.scaleX * width / 2, left.x)
        near(face.x + face.scaleX * width / 2, right.x)
        near(face.scaleY * (1 - 2 * face.insetLeft), left.height)
        near(face.scaleY * (1 - 2 * face.insetRight), right.height)
      }
    }
  }
})

test('discard stale releases, respond to the most recent reversal', () => {
  const points = [{ at: 0, pos: 0 }, { at: 75, pos: 1.1 }, { at: 150, pos: .8 }]
  assert.equal(releaseVelocity(points, 235), 0)
  near(releaseVelocity(points, 150), -4)
  assert.equal(releaseVelocity([{ at: 0, pos: 0 }, { at: 80, pos: .02 }], 80), 0)
  assert.equal(releaseVelocity([], 5), 0)
})

test('slow drags snap, moderate flicks carry, fast throws are capped', () => {
  assert.equal(glide(3.42).target, 3)
  assert.equal(glide(-3.55).target, -4)
  assert.equal(glide(3.42, 6).target, 6)
  assert.equal(glide(3.42, -7).target, 0)
  assert.equal(glide(0, 9).target, 5)
  assert.equal(glide(0, 40).target, 12)
  assert.equal(glide(0, -40).target, -12)
})

test('stronger flicks coast farther and longer in either direction', () => {
  assert.equal(glide(0, 9).target, glide(0, 10).target)
  assert.ok(glide(0, 9).coast < glide(0, 10).coast)
  for (const sign of [-1, 1]) {
    let prev = glide(0)
    for (const speed of [2, 6, 12, 16, 20]) {
      const m = glide(0, sign * speed)
      assert.ok(Math.abs(m.target) > Math.abs(prev.target))
      assert.ok(m.coast > prev.coast)
      prev = m
    }
  }
})

test('a flick keeps its release speed and enters the spring without a kick', () => {
  for (const speed of [-16, -5, 3, 10, 20]) {
    const m = glide(.2, speed)
    near(advance(m, 0).speed, speed)
    const dt = 1e-6
    const before = (m.arrival - advance(m, m.coast - dt).speed) / dt
    const after = (advance(m, m.coast + dt).speed - m.arrival) / dt
    assert.ok(Math.abs(before - after) < .01)
  }
})

test('a small spring rebound settles on the exact slot at 60/144Hz', () => {
  for (const speed of [-20, -8, -3, -1.5, 0, 1, 3.2, 7.1, 20]) {
    for (let i = -10; i <= 10; i++) {
      const m = glide(i / 10, speed)
      const times = []
      for (const hz of [60, 144]) {
        const direction = Math.sign(m.target - m.origin)
        let rebound = 0
        let result, frame = 0
        do {
          result = advance(m, frame++ / hz)
          rebound = Math.max(rebound, (result.pos - m.target) * direction)
          assert.ok(frame / hz < 1.65)
        } while (!result.done)
        assert.ok(rebound < .06)
        if (direction) assert.ok(rebound > 0)
        assert.equal(result.pos, m.target)
        assert.equal(result.speed, 0)
        times.push((frame - 1) / hz)
      }
      assert.ok(Math.abs(times[0] - times[1]) <= 1 / 60)
    }
  }
})

test('lighting mixes neighbors and wraps without a discontinuity', () => {
  const colors = ['#000000', '#ffffff', '#112233']
  assert.equal(accentAt(colors, .5), '128 128 128')
  assert.equal(accentAt(colors, -.2), accentAt(colors, 2.8))
  assert.equal(accentAt(['invalid'], 0), '181 182 212')
})

test('split projection agrees with the shared camera at every point on a card', () => {
  for (const phone of [true, false]) {
    const limit = drumGeometry(phone).limit
    for (let step = -99; step <= 99; step++) {
      const offset = limit * step / 100
      const p = planeAt(offset, 10, phone)
      for (const x of [-.5, -.25, 0, .25, .5]) {
        const projected = project(offset, x, phone)
        const height = p.scale / (1 + p.slope * x)
        near(projected.height, height)
        near(projected.x, p.x * p.scale + x * p.facing * height)
      }
    }
  }
})
