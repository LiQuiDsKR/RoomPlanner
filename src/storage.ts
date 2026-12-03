import { uid } from './ops'
import type { Furniture, Label, Opening, Plan, Vec, Wall, WallSide } from './types'

const KEY = 'roomplanner.plan.v1'

export function emptyPlan(): Plan {
  return { version: 1, name: '내 방', walls: [], openings: [], furniture: [], labels: [] }
}

const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback)
const str = (v: unknown, fallback: string) => (typeof v === 'string' ? v : fallback)
const vec = (v: unknown): Vec | null => {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  if (typeof o.x !== 'number' || typeof o.y !== 'number') return null
  if (!Number.isFinite(o.x) || !Number.isFinite(o.y)) return null
  return { x: o.x, y: o.y }
}
const list = (v: unknown): Record<string, unknown>[] =>
  Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object') : []

/** Validate untrusted JSON (a file or old local data) into a Plan. */
export function parsePlan(data: unknown): Plan | null {
  if (!data || typeof data !== 'object') return null
  const raw = data as Record<string, unknown>
  if (!Array.isArray(raw.walls) || !Array.isArray(raw.furniture)) return null

  const walls: Wall[] = []
  for (const w of list(raw.walls)) {
    const a = vec(w.a)
    const b = vec(w.b)
    if (!a || !b) continue
    const side = w.side === 1 || w.side === -1 ? (w.side as WallSide) : 0
    walls.push({ id: str(w.id, uid()), a, b, thickness: Math.max(1, num(w.thickness, 10)), side })
  }
  const wallIds = new Set(walls.map((w) => w.id))

  const openings: Opening[] = []
  for (const o of list(raw.openings)) {
    const wallId = str(o.wallId, '')
    if (!wallIds.has(wallId)) continue
    openings.push({
      id: str(o.id, uid()),
      wallId,
      kind: o.kind === 'window' ? 'window' : 'door',
      offset: num(o.offset, 50),
      width: Math.max(10, num(o.width, 90)),
      flipSide: o.flipSide === true,
      flipHinge: o.flipHinge === true,
    })
  }

  const furniture: Furniture[] = []
  for (const f of list(raw.furniture)) {
    furniture.push({
      id: str(f.id, uid()),
      type: str(f.type, 'box'),
      name: str(f.name, '가구').slice(0, 40),
      x: num(f.x, 0),
      y: num(f.y, 0),
      w: Math.max(5, num(f.w, 100)),
      d: Math.max(5, num(f.d, 60)),
      rotation: num(f.rotation, 0),
      color: /^#[0-9a-fA-F]{6}$/.test(str(f.color, '')) ? (f.color as string) : '#E9D5D3',
    })
  }

  const labels: Label[] = []
  for (const l of list(raw.labels)) {
    const text = str(l.text, '').slice(0, 30)
    if (!text) continue
    labels.push({ id: str(l.id, uid()), text, x: num(l.x, 0), y: num(l.y, 0) })
  }

  return { version: 1, name: str(raw.name, '내 방').slice(0, 60), walls, openings, furniture, labels }
}

export function loadPlan(): Plan {
  try {
    const text = localStorage.getItem(KEY)
    if (text) return parsePlan(JSON.parse(text)) ?? emptyPlan()
  } catch {
    // storage unavailable or corrupt: start fresh
  }
  return emptyPlan()
}

export function savePlan(plan: Plan) {
  try {
    localStorage.setItem(KEY, JSON.stringify(plan))
  } catch {
    // storage full or blocked: the plan still lives in memory
  }
}

export function safeFileName(name: string) {
  return (name.trim() || 'roomplanner').replace(/[\\/:*?"<>|#&']/g, '').slice(0, 60)
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function downloadPlanJSON(plan: Plan) {
  const blob = new Blob([JSON.stringify(plan, null, 2)], { type: 'application/json' })
  downloadBlob(blob, `${safeFileName(plan.name)}.json`)
}

export async function readPlanFile(file: File): Promise<Plan | null> {
  try {
    return parsePlan(JSON.parse(await file.text()))
  } catch {
    return null
  }
}
