import { catalogItem } from './catalog'
import { uid } from './ops'
import type { Furniture, Label, Opening, Plan, Vec, Wall, WallSide } from './types'

/**
 * Ready-made plans that can be loaded by typing a short code.
 * All values are in cm, origin at the unit's top-left structural grid line.
 */
export interface PlanTemplate {
  code: string
  /** Other codes that load the same plan, compared after normalizeCode. */
  aliases: string[]
  title: string
  description: string
  build: () => Plan
}

/** "102동 401호", "102-401", " 401 " -> "102401" / "401" */
export function normalizeCode(input: string) {
  return input.replace(/[\s\-_.동호]/g, '').toLowerCase()
}

/* ---------- small builders ---------- */

interface WallSpec {
  key: string
  a: [number, number]
  b: [number, number]
  t: number
  side?: WallSide
}

interface OpeningSpec {
  wall: string
  kind: 'door' | 'window'
  /** Distance from the wall's start point to the opening center. */
  at: number
  width: number
  flipSide?: boolean
  flipHinge?: boolean
}

interface FurnitureSpec {
  type: string
  name?: string
  x: number
  y: number
  w?: number
  d?: number
  rotation?: number
}

function makePlan(
  name: string,
  wallSpecs: WallSpec[],
  openingSpecs: OpeningSpec[],
  furnitureSpecs: FurnitureSpec[],
  labelSpecs: [string, number, number][],
): Plan {
  const ids = new Map<string, string>()
  const v = ([x, y]: [number, number]): Vec => ({ x, y })
  const walls: Wall[] = wallSpecs.map((s) => {
    const id = uid()
    ids.set(s.key, id)
    return { id, a: v(s.a), b: v(s.b), thickness: s.t, side: s.side ?? 0 }
  })
  const openings: Opening[] = openingSpecs.map((s) => ({
    id: uid(),
    wallId: ids.get(s.wall) ?? '',
    kind: s.kind,
    offset: s.at,
    width: s.width,
    flipSide: s.flipSide ?? false,
    flipHinge: s.flipHinge ?? false,
  }))
  const furniture: Furniture[] = furnitureSpecs.map((s) => {
    const item = catalogItem(s.type)
    return {
      id: uid(),
      type: s.type,
      name: s.name ?? item?.name ?? '가구',
      x: s.x,
      y: s.y,
      w: s.w ?? item?.w ?? 100,
      d: s.d ?? item?.d ?? 60,
      rotation: s.rotation ?? 0,
      color: item?.color ?? '#E9D5D3',
    }
  })
  const labels: Label[] = labelSpecs.map(([text, x, y]) => ({ id: uid(), text, x, y }))
  return { version: 1, name, walls, openings, furniture, labels }
}

/* ---------- 102동 401호 ----------
 * Source: 동작구 상도동 SH매입임대주택 지상4층 평면도 (A-103), 102동 401호.
 * Grid X4 is x = 0, the top grid line is y = 0. Lines of the outer walls are the
 * room-side faces and their thickness goes outward (side -1).
 *
 *   A(15,15) ---------------------------- B(326,15)
 *   | 다용도실 |      욕실               |
 *   |--door---|                          |
 *   | 주방     |         C'(270,203) ---- C(326,203)
 *   |          | 수납장/신발장 |
 *   |          |  현관       = 현관문
 *   |          |-------------E(270,440) -- F(307.5,440)
 *   |  거실/침실                           |
 *   H(15,797) ---------------------------- G(307.5,797)
 */
function build102_401(): Plan {
  const walls: WallSpec[] = [
    // unit outline, clockwise, thickness outward
    { key: 'top', a: [15, 15], b: [326, 15], t: 30, side: -1 },
    { key: 'bathR', a: [326, 15], b: [326, 203], t: 38, side: -1 },
    { key: 'awpd', a: [326, 203], b: [270, 203], t: 22, side: -1 },
    { key: 'entry', a: [270, 203], b: [270, 440], t: 20, side: -1 },
    { key: 'core', a: [270, 440], b: [307.5, 440], t: 25, side: -1 },
    { key: 'stair', a: [307.5, 440], b: [307.5, 797], t: 25, side: -1 },
    { key: 'bottom', a: [307.5, 797], b: [15, 797], t: 30, side: -1 },
    { key: 'left', a: [15, 797], b: [15, 15], t: 30, side: -1 },
    // partitions (centered)
    { key: 'utility', a: [15, 120], b: [182.5, 120], t: 15 },
    { key: 'bathL', a: [190, 15], b: [190, 214], t: 15 },
    { key: 'bathB', a: [182.5, 214], b: [270, 214], t: 22 },
    { key: 'entryB', a: [183, 435], b: [270, 435], t: 10 },
  ]

  const openings: OpeningSpec[] = [
    // 현관문: opens out to the lobby, hinge on the 신발장 side
    { wall: 'entry', kind: 'door', at: 162, width: 100, flipSide: true },
    // 욕실 door: hinge at the bottom, swings into the bathroom
    { wall: 'bathL', kind: 'door', at: 150, width: 70, flipHinge: true },
    // 다용도실 door: swings toward the kitchen
    { wall: 'utility', kind: 'door', at: 116, width: 90, flipSide: true },
    { wall: 'top', kind: 'window', at: 105, width: 115 },
    { wall: 'top', kind: 'window', at: 244, width: 56 },
    { wall: 'left', kind: 'window', at: 521, width: 90 },
    { wall: 'bottom', kind: 'window', at: 143.5, width: 205 },
  ]

  const furniture: FurnitureSpec[] = [
    // kitchen along the left wall: cooktop (washer below) at the top, sink at the bottom
    { type: 'counter', name: '싱크대', x: 42.5, y: 242.5, w: 169, d: 55, rotation: 270 },
    { type: 'fridge', name: '냉장고', x: 42.5, y: 371, w: 88, d: 55, rotation: 270 },
    { type: 'box', name: '설비', x: 44.5, y: 94.5, w: 59, d: 27 },
    { type: 'box', name: '설비', x: 44.5, y: 144, w: 59, d: 27 },
    // built-ins
    { type: 'drawer', name: '수납장', x: 227.5, y: 245, w: 85, d: 40 },
    { type: 'drawer', name: '신발장', x: 227.5, y: 285, w: 85, d: 40 },
    { type: 'wardrobe', name: '붙박이장', x: 261, y: 470, w: 93, d: 60 },
    // bathroom
    { type: 'basin', x: 280, y: 37.5 },
    { type: 'toilet', x: 296, y: 174, w: 40, d: 60, rotation: 90 },
    // suggested bed from the drawing (dashed)
    { type: 'bed-single', x: 257.5, y: 697, rotation: 180 },
  ]

  const labels: [string, number, number][] = [
    ['다용도실', 120, 60],
    ['욕실', 232, 95],
    ['주방', 128, 250],
    ['현관', 226, 372],
    ['거실/침실', 110, 560],
  ]

  return makePlan('102동 401호', walls, openings, furniture, labels)
}

export const TEMPLATES: PlanTemplate[] = [
  {
    code: '401',
    aliases: ['102401'],
    title: '102동 401호',
    description: '상도동 SH매입임대 원룸, 전용 약 22㎡',
    build: build102_401,
  },
]

export function findTemplate(input: string): PlanTemplate | undefined {
  const c = normalizeCode(input)
  if (!c) return undefined
  return TEMPLATES.find((t) => normalizeCode(t.code) === c || t.aliases.some((a) => normalizeCode(a) === c))
}
