import type { Furniture, Opening, Vec, Wall } from './types'

export const add = (a: Vec, b: Vec): Vec => ({ x: a.x + b.x, y: a.y + b.y })
export const sub = (a: Vec, b: Vec): Vec => ({ x: a.x - b.x, y: a.y - b.y })
export const mul = (a: Vec, k: number): Vec => ({ x: a.x * k, y: a.y * k })
export const dot = (a: Vec, b: Vec) => a.x * b.x + a.y * b.y
export const cross = (a: Vec, b: Vec) => a.x * b.y - a.y * b.x
export const len = (a: Vec) => Math.hypot(a.x, a.y)
export const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y)
export const perp = (a: Vec): Vec => ({ x: -a.y, y: a.x })
export const norm = (a: Vec): Vec => {
  const l = len(a)
  return l < 1e-9 ? { x: 1, y: 0 } : { x: a.x / l, y: a.y / l }
}
export const samePoint = (a: Vec, b: Vec, eps = 0.5) => dist(a, b) <= eps

export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))
export const deg2rad = (d: number) => (d * Math.PI) / 180
export const rad2deg = (r: number) => (r * 180) / Math.PI

/** Round away floating point noise (0.01 cm precision). */
export const clean = (n: number) => Math.round(n * 100) / 100
export const cleanVec = (p: Vec): Vec => ({ x: clean(p.x), y: clean(p.y) })
export const roundTo = (n: number, step: number) => Math.round(n / step) * step
export const snapToGrid = (p: Vec, step: number): Vec => ({ x: roundTo(p.x, step), y: roundTo(p.y, step) })

export function normalizeDeg(d: number) {
  let r = d % 360
  if (r < 0) r += 360
  return clean(r)
}

export function rotate(p: Vec, deg: number): Vec {
  const r = deg2rad(deg)
  const c = Math.cos(r)
  const s = Math.sin(r)
  return { x: p.x * c - p.y * s, y: p.x * s + p.y * c }
}

/** Keep the rough direction from `from` to `to` but snap its angle and length. */
export function snapSegment(from: Vec, to: Vec, angleStep: number, lengthStep: number): Vec {
  const d = sub(to, from)
  let l = len(d)
  if (l < 1e-6) return { ...from }
  let ang = Math.atan2(d.y, d.x)
  if (angleStep > 0) ang = deg2rad(roundTo(rad2deg(ang), angleStep))
  if (lengthStep > 0) l = Math.max(lengthStep, roundTo(l, lengthStep))
  return cleanVec({ x: from.x + Math.cos(ang) * l, y: from.y + Math.sin(ang) * l })
}

/** Point at `length` from `from`, in the snapped direction toward `toward`. */
export function pointAtLength(from: Vec, toward: Vec, length: number, angleStep: number): Vec {
  const d = sub(toward, from)
  let ang = len(d) < 1e-6 ? 0 : Math.atan2(d.y, d.x)
  if (angleStep > 0) ang = deg2rad(roundTo(rad2deg(ang), angleStep))
  return cleanVec({ x: from.x + Math.cos(ang) * length, y: from.y + Math.sin(ang) * length })
}

export function projectOnSegment(p: Vec, a: Vec, b: Vec) {
  const ab = sub(b, a)
  const l2 = dot(ab, ab)
  const t = l2 < 1e-9 ? 0 : clamp(dot(sub(p, a), ab) / l2, 0, 1)
  const point = add(a, mul(ab, t))
  return { t, point, distance: dist(p, point), along: t * Math.sqrt(l2) }
}

/* ---------- walls ---------- */

export const wallLength = (w: Wall) => dist(w.a, w.b)
export const wallDir = (w: Wall) => norm(sub(w.b, w.a))
export const wallNormal = (w: Wall) => perp(wallDir(w))
export const wallAngle = (w: Wall) => rad2deg(Math.atan2(w.b.y - w.a.y, w.b.x - w.a.x))

/** Offsets of the two wall faces along wallNormal, low to high. */
export function wallSpan(w: Wall): [number, number] {
  const t = w.thickness
  if (w.side === 0) return [-t / 2, t / 2]
  return w.side === 1 ? [0, t] : [-t, 0]
}

function otherWallAt(walls: Wall[], self: Wall, p: Vec): Wall | undefined {
  return walls.find((o) => o.id !== self.id && (samePoint(o.a, p) || samePoint(o.b, p)))
}

/** Local frame of a wall seen from one of its endpoints, looking into the wall. */
function frameAt(w: Wall, p: Vec) {
  const d = wallDir(w)
  const [lo, hi] = wallSpan(w)
  if (samePoint(w.a, p)) return { u: d, n: perp(d), span: [lo, hi] as [number, number] }
  const u = mul(d, -1)
  return { u, n: perp(u), span: [-hi, -lo] as [number, number] }
}

/**
 * How far each face of `w` extends (positive = into the wall) at endpoint p,
 * so that it meets the matching face of the joined wall (miter join).
 * Returns values for the faces at frame offsets [span[0], span[1]].
 */
function jointExtents(w: Wall, p: Vec, walls: Wall[]): [number, number] {
  const o = otherWallAt(walls, w, p)
  if (!o) return [0, 0]
  const f1 = frameAt(w, p)
  const f2 = frameAt(o, p)
  const solve = (l: number, m: number) => {
    // P + n1*l + u1*t = P + n2*m + u2*s
    const rhs = sub(mul(f2.n, m), mul(f1.n, l))
    const den = cross(f1.u, mul(f2.u, -1))
    if (Math.abs(den) < 1e-6) return 0
    const t = cross(rhs, mul(f2.u, -1)) / den
    const limit = w.thickness * 3
    return clamp(t, -limit, limit)
  }
  // face l0 meets o's face m1, face l1 meets o's face m0
  return [solve(f1.span[0], f2.span[1]), solve(f1.span[1], f2.span[0])]
}

export function wallPolygon(w: Wall, walls: Wall[]): Vec[] {
  const d = wallDir(w)
  const n = perp(d)
  const [lo, hi] = wallSpan(w)
  const [aLo, aHi] = jointExtents(w, w.a, walls)
  // At b the frame is flipped: frame span[0] is the hi face, span[1] the lo face.
  const [bHi, bLo] = jointExtents(w, w.b, walls)
  return [
    add(add(w.a, mul(n, lo)), mul(d, aLo)),
    sub(add(w.b, mul(n, lo)), mul(d, bLo)),
    sub(add(w.b, mul(n, hi)), mul(d, bHi)),
    add(add(w.a, mul(n, hi)), mul(d, aHi)),
  ]
}

export function openingCenterOffset(o: Opening, w: Wall) {
  const L = wallLength(w)
  if (L <= o.width) return L / 2
  return clamp(o.offset, o.width / 2, L - o.width / 2)
}

/* ---------- rooms ---------- */

export interface Room {
  points: Vec[]
  area: number
  centroid: Vec
  wallIds: string[]
}

export function signedArea(points: Vec[]) {
  let s = 0
  for (let i = 0; i < points.length; i++) {
    const p = points[i]
    const q = points[(i + 1) % points.length]
    s += p.x * q.y - q.x * p.y
  }
  return s / 2
}

function centroidOf(points: Vec[]): Vec {
  const A = signedArea(points)
  if (Math.abs(A) < 1e-6) {
    const sum = points.reduce((acc, p) => add(acc, p), { x: 0, y: 0 })
    return mul(sum, 1 / points.length)
  }
  let cx = 0
  let cy = 0
  for (let i = 0; i < points.length; i++) {
    const p = points[i]
    const q = points[(i + 1) % points.length]
    const f = p.x * q.y - q.x * p.y
    cx += (p.x + q.x) * f
    cy += (p.y + q.y) * f
  }
  return { x: cx / (6 * A), y: cy / (6 * A) }
}

/** Closed loops made of walls whose every corner joins exactly two walls. */
export function findRooms(walls: Wall[]): Room[] {
  const key = (p: Vec) => `${Math.round(p.x)},${Math.round(p.y)}`
  const nodes = new Map<string, Wall[]>()
  for (const w of walls) {
    for (const p of [w.a, w.b]) {
      const k = key(p)
      const list = nodes.get(k)
      if (list) list.push(w)
      else nodes.set(k, [w])
    }
  }
  const visited = new Set<string>()
  const rooms: Room[] = []
  for (const first of walls) {
    if (visited.has(first.id)) continue
    const startKey = key(first.a)
    const points: Vec[] = [first.a]
    const ids: string[] = [first.id]
    visited.add(first.id)
    let current = first
    let at = first.b
    let closed = false
    for (let guard = 0; guard <= walls.length; guard++) {
      const k = key(at)
      if (k === startKey) {
        closed = true
        break
      }
      const here = nodes.get(k) ?? []
      if (here.length !== 2) break
      const next = here[0].id === current.id ? here[1] : here[0]
      if (visited.has(next.id)) break
      points.push(at)
      ids.push(next.id)
      visited.add(next.id)
      at = samePoint(next.a, at, 1) ? next.b : next.a
      current = next
    }
    if (closed && points.length >= 3 && nodes.get(startKey)?.length === 2) {
      const area = Math.abs(signedArea(points)) / 10000
      if (area > 0.05) rooms.push({ points, area, centroid: centroidOf(points), wallIds: ids })
    }
  }
  return rooms
}

/* ---------- furniture ---------- */

export function furnitureCorners(f: Pick<Furniture, 'x' | 'y' | 'w' | 'd' | 'rotation'>): Vec[] {
  const hw = f.w / 2
  const hd = f.d / 2
  const local: Vec[] = [
    { x: -hw, y: -hd },
    { x: hw, y: -hd },
    { x: hw, y: hd },
    { x: -hw, y: hd },
  ]
  return local.map((p) => add(rotate(p, f.rotation), { x: f.x, y: f.y }))
}

/** Separating axis test for two convex polygons; touching edges do not count. */
export function polygonsOverlap(A: Vec[], B: Vec[], tolerance = 0.5) {
  for (const poly of [A, B]) {
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i]
      const q = poly[(i + 1) % poly.length]
      const axis = norm(perp(sub(q, p)))
      let minA = Infinity
      let maxA = -Infinity
      let minB = Infinity
      let maxB = -Infinity
      for (const v of A) {
        const s = dot(v, axis)
        minA = Math.min(minA, s)
        maxA = Math.max(maxA, s)
      }
      for (const v of B) {
        const s = dot(v, axis)
        minB = Math.min(minB, s)
        maxB = Math.max(maxB, s)
      }
      if (maxA <= minB + tolerance || maxB <= minA + tolerance) return false
    }
  }
  return true
}

/**
 * Nudge a furniture piece so that its edge sits flush against a nearby wall face.
 * Works for walls at any angle; applies up to two non-parallel snaps.
 */
export function magnetToWalls(f: Furniture, walls: Wall[], threshold: number): Vec {
  let pos = { x: f.x, y: f.y }
  const used: Vec[] = []
  for (let pass = 0; pass < 2; pass++) {
    const corners = furnitureCorners({ ...f, ...pos })
    let best: { shift: Vec; amount: number; n: Vec } | null = null
    for (const w of walls) {
      const d = wallDir(w)
      const n = perp(d)
      if (used.some((u) => Math.abs(cross(u, n)) < 0.05)) continue
      const L = wallLength(w)
      const along = corners.map((c) => dot(sub(c, w.a), d))
      if (Math.max(...along) < -w.thickness || Math.min(...along) > L + w.thickness) continue
      const [lo, hi] = wallSpan(w)
      const across = corners.map((c) => dot(sub(c, w.a), n))
      const maxS = Math.max(...across)
      const minS = Math.min(...across)
      // furniture on the low side of the wall, its max edge near the lo face
      const g1 = maxS - lo
      if (minS < lo - 1 && Math.abs(g1) < threshold && (!best || Math.abs(g1) < best.amount)) {
        best = { shift: mul(n, -g1), amount: Math.abs(g1), n }
      }
      // furniture on the high side, its min edge near the hi face
      const g2 = minS - hi
      if (maxS > hi + 1 && Math.abs(g2) < threshold && (!best || Math.abs(g2) < best.amount)) {
        best = { shift: mul(n, -g2), amount: Math.abs(g2), n }
      }
    }
    if (!best) break
    pos = add(pos, best.shift)
    used.push(best.n)
  }
  return cleanVec(pos)
}

export function pointInPolygon(p: Vec, poly: Vec[]) {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]
    const b = poly[j]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside
  }
  return inside
}

function distToEdges(p: Vec, poly: Vec[]) {
  let d = Infinity
  for (let i = 0; i < poly.length; i++) d = Math.min(d, projectOnSegment(p, poly[i], poly[(i + 1) % poly.length]).distance)
  return d
}

/** A spot inside the room that is as far as possible from walls and furniture, for the area label. */
export function labelSpot(room: Vec[], obstacles: Vec[][], fallback: Vec): Vec {
  const b = boundsOf(room)
  if (!b) return fallback
  const N = 18
  let best = fallback
  let bestScore = -Infinity
  const diag = Math.hypot(b.maxX - b.minX, b.maxY - b.minY)
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const p = { x: b.minX + ((i + 0.5) / N) * (b.maxX - b.minX), y: b.minY + ((j + 0.5) / N) * (b.maxY - b.minY) }
      if (!pointInPolygon(p, room)) continue
      let clear = distToEdges(p, room)
      for (const o of obstacles) {
        if (pointInPolygon(p, o)) {
          clear = -1
          break
        }
        clear = Math.min(clear, distToEdges(p, o))
      }
      if (clear < 0) continue
      const score = Math.min(clear, 60) - (dist(p, fallback) / diag) * 20
      if (score > bestScore) {
        bestScore = score
        best = p
      }
    }
  }
  return best
}

export interface Bounds {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

export function boundsOf(points: Vec[]): Bounds | null {
  if (!points.length) return null
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const p of points) {
    minX = Math.min(minX, p.x)
    minY = Math.min(minY, p.y)
    maxX = Math.max(maxX, p.x)
    maxY = Math.max(maxY, p.y)
  }
  return { minX, minY, maxX, maxY }
}

export const PYEONG = 3.305785

export function formatArea(m2: number) {
  return `${m2.toFixed(1)}㎡ (${(m2 / PYEONG).toFixed(1)}평)`
}

export function formatCm(n: number) {
  const r = Math.round(n * 10) / 10
  return Number.isInteger(r) ? String(r) : r.toFixed(1)
}
