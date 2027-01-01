export const wrap = (index: number, length: number) => ((index % length) + length) % length
export const clamp = (x: number, low: number, high: number) => Math.max(low, Math.min(x, high))

export function distance(index: number, position: number, length: number) {
  const offset = index - position
  return offset - length * Math.round(offset / length)
}

// All dimensions are in units of one artwork slot. The midpoints of the
// panels lie on the circle, with each face tangent at its own midpoint.
function cylinder(degrees: number, gap: number, limit: number) {
  const step = degrees * Math.PI / 180
  // Two neighboring tangent planes meet half a pitch from either midpoint.
  const radius = (1 + gap) / (2 * Math.tan(step / 2))
  // Place the camera so a panel exactly at the limit is edge-on. This lets
  // outgoing work disappear behind the rim before indices wrap around.
  const perspective = radius * (1 / Math.cos(limit * step) - 1)
  return { step, radius, perspective, limit }
}

const wide = cylinder(12, .039, 3)
const compact = cylinder(36, .045, 1.5)
export const drumGeometry = (phone: boolean) => phone ? compact : wide

export function planeAt(delta: number, length: number, phone: boolean) {
  const { step, radius, perspective, limit } = drumGeometry(phone)
  const yaw = delta * step
  const cosine = Math.cos(yaw)
  const z = radius * (cosine - 1)
  const edge = Math.min(limit, length / 2)
  const fadeWidth = phone ? .32 : .5
  const fade = clamp((edge - Math.abs(delta)) / fadeWidth, 0, 1)
  // Use the projected angle so the side facing away from the viewer darkens.
  const facing = (perspective * cosine + z) / (perspective - z)
  return {
    x: radius * Math.sin(yaw),
    z, yaw,
    // Affine placement followed by a local perspective transform.
    scale: perspective / (perspective - z),
    facing,
    slope: Math.sin(yaw) / (perspective - z),
    opacity: fade * fade * (3 - 2 * fade),
    falloff: Math.min(.72, (1 - facing) * (phone ? 1.1 : .98)),
  }
}

// Project both vertical edges explicitly when the renderer drops the
// perspective divide. A tall artwork can be narrower than its slot.
export function projectedFace(p: ReturnType<typeof planeAt>, width: number) {
  const half = width / 2
  const left = p.scale / (1 - half * p.slope)
  const right = p.scale / (1 + half * p.slope)
  const scaleY = Math.max(left, right)
  return {
    x: p.x * p.scale + half * p.facing * (right - left) / 2,
    scaleX: p.facing * (left + right) / 2,
    scaleY,
    insetLeft: (1 - left / scaleY) / 2,
    insetRight: (1 - right / scaleY) / 2,
  }
}

export type Sample = { at: number; pos: number }
export function releaseVelocity(points: Sample[], now: number) {
  const last = points.at(-1)
  if (!last || now - last.at > 80) return 0
  const start = points.find(sample => last.at - sample.at <= 100)!
  const ms = last.at - start.at
  if (ms < 6) return 0
  const speed = 1000 * (last.pos - start.pos) / ms
  const freshness = clamp((80 - (now - last.at)) / 50, 0, 1)
  return Math.abs(speed) < .78 ? 0 : clamp(speed * freshness, -20, 20)
}

export type Motion = { origin: number; velocity: number; target: number; coast: number }

export function glide(origin: number, velocity = 0, target?: number): Motion {
  const stop = target ?? Math.round(origin + clamp(velocity * .19, -3.58, 3.58))
  const span = stop - origin
  // Leave enough distance for critical damping to absorb the residual velocity.
  const v = span * velocity > 0 ? Math.sign(span) * Math.min(Math.abs(velocity), 6 * Math.abs(span)) : 0
  return { origin, velocity: v, target: stop, coast: Math.min(.18, Math.abs(v) * .022) }
}

// Exact time-domain solution. No per-frame integration or velocity-dependent overshoot.
export function advance(motion: Motion, seconds: number) {
  const { origin, velocity, target, coast } = motion
  const friction = 5.5
  const decay = Math.exp(-friction * Math.min(coast, seconds))
  const x = origin + velocity * (1 - decay) / friction
  const v = velocity * decay
  if (seconds < coast) return { pos: x, speed: v, done: false }

  const t = seconds - coast
  const stiffness = 22
  const initial = x - target
  const slope = v + stiffness * initial
  const factor = Math.exp(-stiffness * t)
  const offset = (initial + slope * t) * factor
  const speed = (v - stiffness * slope * t) * factor
  const done = Math.abs(offset) < .0006 && Math.abs(speed) < .014
  return done ? { pos: target, speed: 0, done } : { pos: target + offset, speed, done }
}

export function accentAt(colors: string[], position: number) {
  const index = Math.floor(position)
  const blend = position - index
  const [a, b] = [index, index + 1].map(i => {
    const color = colors[wrap(i, colors.length)]
    return color && /^#[\da-f]{6}$/i.test(color) ? parseInt(color.slice(1), 16) : 0xb5b6d4
  }) as [number, number]
  return [16, 8, 0].map(shift => Math.round(
    ((a >> shift) & 255) * (1 - blend) + ((b >> shift) & 255) * blend
  )).join(' ')
}
