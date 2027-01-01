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
const maxSpeed = 20 // slots per second

export function releaseVelocity(points: Sample[], now: number) {
  const last = points.at(-1)
  if (!last || now - last.at > 80) return 0
  const start = points.find(sample => last.at - sample.at <= 100)!
  const ms = last.at - start.at
  if (ms < 6) return 0
  const speed = 1000 * (last.pos - start.pos) / ms
  const freshness = clamp((80 - (now - last.at)) / 50, 0, 1)
  return Math.abs(speed) < .4 ? 0 : clamp(speed * freshness, -maxSpeed, maxSpeed)
}

export type Motion = { origin: number; velocity: number; target: number; coast: number; arrival: number }

// Equal decay and angular frequency keep the small rebound as the spring slows.
const springRate = 12

// Predict the free stopping distance with rolling friction plus linear drag
// (dv/dt = -friction - drag * v). Round only the final position to a slot.
function stoppingDistance(speed: number) {
  const friction = 1.8
  const drag = 1.4
  const ratio = friction / drag
  return (speed - ratio * Math.log1p(speed / ratio)) / drag
}

export function glide(origin: number, velocity = 0, target?: number): Motion {
  const release = clamp(velocity, -maxSpeed, maxSpeed)
  const range = stoppingDistance(Math.abs(release))
  const stop = target ?? Math.round(origin + Math.sign(release) * range)
  const span = stop - origin
  const distance = Math.abs(span)
  const direction = Math.sign(span)
  // Use the unrounded range for timing. Faster throws coast longer even if
  // both land on the same work. One button step still springs from rest.
  const queued = Math.max(0, distance - 1)
  const speed = release ? clamp(release * direction, 0, 7 * distance) : 4 * queued
  const coast = release
    ? 2 * Math.max(0, range - .25) / (Math.abs(release) + 3.5)
    : 2 * queued / (speed + springRate)
  // Match acceleration at the join. The spring absorbs the remaining
  // distance after coasting at the average of release and arrival speeds.
  const phase = springRate * coast
  const arrival = (2 * springRate * phase * distance + (1 - phase ** 2) * speed) / (1 + phase) ** 2
  return { origin, target: stop, velocity: direction * speed, coast, arrival: direction * arrival }
}

// Match both position and velocity at the handoff to a lightly overshooting spring.
export function advance(motion: Motion, seconds: number) {
  const { origin, velocity, target, coast, arrival } = motion
  if (seconds < coast) {
    const speed = velocity + (arrival - velocity) * seconds / coast
    return { pos: origin + (velocity + speed) * seconds / 2, speed, done: false }
  }

  const t = seconds - coast
  const initial = origin + (velocity + arrival) * coast / 2 - target
  const sine = initial + arrival / springRate
  const phase = springRate * t
  const factor = Math.exp(-phase)
  // The envelope shrinks monotonically, even between display frames.
  if (factor * Math.hypot(initial, sine) < .00075) return { pos: target, speed: 0, done: true }
  const c = Math.cos(phase), s = Math.sin(phase)
  const offset = factor * (initial * c + sine * s)
  const speed = springRate * (factor * (sine * c - initial * s) - offset)
  return { pos: target + offset, speed, done: false }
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
