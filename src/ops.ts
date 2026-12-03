import { catalogItem } from './catalog'
import { add, cleanVec, mul, normalizeDeg, samePoint, signedArea, sub, wallDir } from './geometry'
import type { Furniture, Label, Opening, OpeningKind, Plan, Selection, Vec, Wall, WallSide } from './types'

export const uid = () => Math.random().toString(36).slice(2, 10)

/* ---------- walls ---------- */

export function addWalls(plan: Plan, walls: Wall[]): Plan {
  return { ...plan, walls: [...plan.walls, ...walls] }
}

export function updateWall(plan: Plan, id: string, patch: Partial<Wall>): Plan {
  return { ...plan, walls: plan.walls.map((w) => (w.id === id ? { ...w, ...patch } : w)) }
}

export function deleteWall(plan: Plan, id: string): Plan {
  return {
    ...plan,
    walls: plan.walls.filter((w) => w.id !== id),
    openings: plan.openings.filter((o) => o.wallId !== id),
  }
}

/** Move one wall endpoint; every other endpoint at the same spot follows. */
export function moveEndpoint(plan: Plan, wallId: string, end: 'a' | 'b', to: Vec): Plan {
  const w = plan.walls.find((x) => x.id === wallId)
  if (!w) return plan
  const from = w[end]
  const target = cleanVec(to)
  return {
    ...plan,
    walls: plan.walls.map((x) => ({
      ...x,
      a: samePoint(x.a, from) ? target : x.a,
      b: samePoint(x.b, from) ? target : x.b,
    })),
  }
}

/** Move a whole wall; connected walls stretch to stay attached. */
export function translateWall(plan: Plan, wallId: string, delta: Vec): Plan {
  const w = plan.walls.find((x) => x.id === wallId)
  if (!w) return plan
  const pa = w.a
  const pb = w.b
  const shift = (p: Vec) => {
    if (samePoint(p, pa)) return cleanVec(add(pa, delta))
    if (samePoint(p, pb)) return cleanVec(add(pb, delta))
    return p
  }
  return { ...plan, walls: plan.walls.map((x) => ({ ...x, a: shift(x.a), b: shift(x.b) })) }
}

/**
 * Change a wall's length keeping its start fixed. If another wall is attached at
 * the end, that wall is pushed along with it, so a rectangle stays a rectangle.
 */
export function setWallLength(plan: Plan, wallId: string, length: number): Plan {
  const w = plan.walls.find((x) => x.id === wallId)
  if (!w || length <= 0) return plan
  const newB = add(w.a, mul(wallDir(w), length))
  const next = plan.walls.find((o) => o.id !== w.id && (samePoint(o.a, w.b) || samePoint(o.b, w.b)))
  if (next) return translateWall(plan, next.id, sub(newB, w.b))
  return moveEndpoint(plan, wallId, 'b', newB)
}

export function setWallAngle(plan: Plan, wallId: string, deg: number): Plan {
  const w = plan.walls.find((x) => x.id === wallId)
  if (!w) return plan
  const l = Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y)
  const r = (deg * Math.PI) / 180
  return moveEndpoint(plan, wallId, 'b', { x: w.a.x + Math.cos(r) * l, y: w.a.y + Math.sin(r) * l })
}

/** Four walls whose inner faces form an x*y rectangle at (left, top). */
export function rectWalls(left: number, top: number, width: number, height: number, thickness: number): Wall[] {
  const p = [
    { x: left, y: top },
    { x: left + width, y: top },
    { x: left + width, y: top + height },
    { x: left, y: top + height },
  ].map(cleanVec)
  // Clockwise on screen: the wall body goes to side -1, outside the room.
  return p.map((a, i) => ({ id: uid(), a, b: p[(i + 1) % 4], thickness, side: -1 as WallSide }))
}

/** After a loop is closed, push every wall's thickness outward so the drawn lines are the inner faces. */
export function setLoopSides(plan: Plan, wallIds: string[]): Plan {
  const chain = wallIds.map((id) => plan.walls.find((w) => w.id === id)).filter((w): w is Wall => !!w)
  if (chain.length < 3) return plan
  const side: WallSide = signedArea(chain.map((w) => w.a)) > 0 ? -1 : 1
  const ids = new Set(wallIds)
  return { ...plan, walls: plan.walls.map((w) => (ids.has(w.id) ? { ...w, side } : w)) }
}

/* ---------- openings ---------- */

export function makeOpening(kind: OpeningKind, wallId: string, offset: number, id = uid()): Opening {
  return { id, wallId, kind, offset, width: kind === 'door' ? 90 : 120, flipSide: false, flipHinge: false }
}

export function addOpening(plan: Plan, o: Opening): Plan {
  return { ...plan, openings: [...plan.openings, o] }
}

export function updateOpening(plan: Plan, id: string, patch: Partial<Opening>): Plan {
  return { ...plan, openings: plan.openings.map((o) => (o.id === id ? { ...o, ...patch } : o)) }
}

export function deleteOpening(plan: Plan, id: string): Plan {
  return { ...plan, openings: plan.openings.filter((o) => o.id !== id) }
}

/* ---------- furniture ---------- */

export function makeFurniture(type: string, at: Vec, id = uid()): Furniture {
  const item = catalogItem(type)
  return {
    id,
    type,
    name: item?.name ?? '가구',
    x: Math.round(at.x),
    y: Math.round(at.y),
    w: item?.w ?? 100,
    d: item?.d ?? 60,
    rotation: 0,
    color: item?.color ?? '#E9D5D3',
  }
}

export function addFurniture(plan: Plan, f: Furniture): Plan {
  return { ...plan, furniture: [...plan.furniture, f] }
}

export function updateFurniture(plan: Plan, id: string, patch: Partial<Furniture>): Plan {
  return {
    ...plan,
    furniture: plan.furniture.map((f) => {
      if (f.id !== id) return f
      const next = { ...f, ...patch }
      next.rotation = normalizeDeg(next.rotation)
      return next
    }),
  }
}

export function deleteFurniture(plan: Plan, id: string): Plan {
  return { ...plan, furniture: plan.furniture.filter((f) => f.id !== id) }
}

export function duplicateFurniture(plan: Plan, id: string, newId: string): Plan {
  const f = plan.furniture.find((x) => x.id === id)
  if (!f) return plan
  return addFurniture(plan, { ...f, id: newId, x: f.x + 20, y: f.y + 20 })
}

export function rotateFurniture(plan: Plan, id: string, by: number): Plan {
  const f = plan.furniture.find((x) => x.id === id)
  if (!f) return plan
  return updateFurniture(plan, id, { rotation: f.rotation + by })
}

export function nudgeFurniture(plan: Plan, id: string, delta: Vec): Plan {
  const f = plan.furniture.find((x) => x.id === id)
  if (!f) return plan
  const p = cleanVec(add({ x: f.x, y: f.y }, delta))
  return updateFurniture(plan, id, p)
}

/* ---------- labels ---------- */

export function addLabel(plan: Plan, l: Label): Plan {
  return { ...plan, labels: [...plan.labels, l] }
}

export function updateLabel(plan: Plan, id: string, patch: Partial<Label>): Plan {
  return { ...plan, labels: plan.labels.map((l) => (l.id === id ? { ...l, ...patch } : l)) }
}

export function deleteLabel(plan: Plan, id: string): Plan {
  return { ...plan, labels: plan.labels.filter((l) => l.id !== id) }
}

/* ---------- selection ---------- */

export function deleteSelection(plan: Plan, sel: Selection): Plan {
  if (!sel) return plan
  if (sel.kind === 'wall') return deleteWall(plan, sel.id)
  if (sel.kind === 'opening') return deleteOpening(plan, sel.id)
  if (sel.kind === 'label') return deleteLabel(plan, sel.id)
  return deleteFurniture(plan, sel.id)
}

export function selectionExists(plan: Plan, sel: Selection) {
  if (!sel) return false
  if (sel.kind === 'wall') return plan.walls.some((w) => w.id === sel.id)
  if (sel.kind === 'opening') return plan.openings.some((o) => o.id === sel.id)
  if (sel.kind === 'label') return plan.labels.some((l) => l.id === sel.id)
  return plan.furniture.some((f) => f.id === sel.id)
}

export function planPoints(plan: Plan): Vec[] {
  const pts: Vec[] = []
  for (const w of plan.walls) {
    const pad = w.thickness
    pts.push(sub(w.a, { x: pad, y: pad }), add(w.a, { x: pad, y: pad }), sub(w.b, { x: pad, y: pad }), add(w.b, { x: pad, y: pad }))
  }
  for (const f of plan.furniture) {
    const r = Math.hypot(f.w, f.d) / 2
    pts.push({ x: f.x - r, y: f.y - r }, { x: f.x + r, y: f.y + r })
  }
  return pts
}
