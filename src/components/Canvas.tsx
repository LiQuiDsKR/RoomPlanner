import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type Dispatch,
  type DragEvent as ReactDragEvent,
  type MutableRefObject,
  type PointerEvent as ReactPointerEvent,
  type SetStateAction,
} from 'react'
import {
  add,
  clamp,
  dist,
  formatCm,
  magnetToWalls,
  mul,
  openingCenterOffset,
  perp,
  projectOnSegment,
  rad2deg,
  roundTo,
  samePoint,
  snapSegment,
  snapToGrid,
  sub,
  wallAngle,
  wallDir,
  wallLength,
  wallPolygon,
  wallSpan,
} from '../geometry'
import { moveEndpoint, translateWall, updateFurniture, updateLabel, updateOpening } from '../ops'
import { COBALT, FLOOR, INK } from '../palette'
import type { OpeningKind, Plan, Selection, Tool, Vec, View, Wall, WallDraft } from '../types'
import { useCoarsePointer } from '../hooks'
import { labelBox, PlanDrawing } from './PlanDrawing'

export interface Editor {
  apply: (fn: (p: Plan) => Plan) => void
  begin: () => void
  commit: () => void
  /** Drop the edit in progress and restore the plan from before it began. */
  cancel: () => void
}

export const MIN_SCALE = 0.05
export const MAX_SCALE = 6

export function zoomAt(v: View, at: Vec, factor: number): View {
  const s = clamp(v.s * factor, MIN_SCALE, MAX_SCALE)
  const k = s / v.s
  return { s, tx: at.x - (at.x - v.tx) * k, ty: at.y - (at.y - v.ty) * k }
}

type Hit = { kind: string; id: string } | null

type Drag =
  | { kind: 'tap'; start: Vec; startView: View; moved: boolean; alt: boolean; panOnly: boolean; hit: Hit }
  | { kind: 'furniture'; id: string; startWorld: Vec; startScreen: Vec; orig: Vec; moved: boolean; touch: boolean }
  | { kind: 'label'; id: string; startWorld: Vec; startScreen: Vec; orig: Vec; moved: boolean; touch: boolean }
  | { kind: 'rotate'; id: string; center: Vec }
  | { kind: 'wall'; id: string; startWorld: Vec; startScreen: Vec; base: Plan; moved: boolean }
  | { kind: 'endpoint'; id: string; end: 'a' | 'b'; base: Plan; fixed: Vec; from: Vec }
  | { kind: 'opening'; id: string; grab: number }
  | { kind: 'room'; start: Vec }
  | { kind: 'measure'; start: Vec }
  | { kind: 'pinch'; startDist: number; startMid: Vec; startView: View }
  | { kind: 'aim' }

const EDIT_DRAGS = new Set(['furniture', 'label', 'rotate', 'wall', 'endpoint', 'opening'])

interface Props {
  plan: Plan
  view: View
  setView: Dispatch<SetStateAction<View>>
  tool: Tool
  selection: Selection
  onSelect: (s: Selection) => void
  snap: boolean
  showDims: boolean
  collisions: Set<string>
  draft: WallDraft | null
  lengthInput: string
  wallThickness: number
  edit: Editor
  cursorRef: MutableRefObject<Vec | null>
  onWallPoint: (p: Vec) => void
  onFinishDraft: () => void
  onAddOpening: (kind: OpeningKind, wallId: string, along: number) => void
  onCreateRoom: (x: number, y: number, w: number, h: number) => void
  onDropFurniture: (type: string, at: Vec) => void
  onViewport: (size: { w: number; h: number }) => void
}

const NS = 'non-scaling-stroke' as const
const roundVec = (p: Vec): Vec => ({ x: Math.round(p.x), y: Math.round(p.y) })
const midpoint = (a: Vec, b: Vec): Vec => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })

const HINTS: Partial<Record<Tool, string>> = {
  room: '끌어서 사각형 방을 그려요. 그린 선이 방 안쪽 벽면이 돼요.',
  door: '문을 달 벽을 누르세요.',
  window: '창문을 달 벽을 누르세요.',
  measure: '두 점 사이를 끌어서 거리를 재요.',
}

const TOUCH_HINTS: Partial<Record<Tool, string>> = {
  ...HINTS,
  room: '한 손가락으로 끌어서 사각형 방을 그려요. 화면 이동은 두 손가락으로.',
  measure: '한 손가락으로 끌어서 거리를 재요. 화면 이동은 두 손가락으로.',
}

export function Canvas(props: Props) {
  const {
    plan,
    view,
    setView,
    tool,
    selection,
    onSelect,
    snap,
    showDims,
    collisions,
    draft,
    lengthInput,
    wallThickness,
    edit,
    cursorRef,
    onWallPoint,
    onFinishDraft,
    onAddOpening,
    onCreateRoom,
    onDropFurniture,
    onViewport,
  } = props

  const wrapRef = useRef<HTMLDivElement>(null)
  const viewRef = useRef(view)
  const planRef = useRef(plan)
  useLayoutEffect(() => {
    viewRef.current = view
    planRef.current = plan
  })

  const drag = useRef<Drag | null>(null)
  const pointers = useRef(new Map<number, Vec>())
  const spaceDown = useRef(false)
  const [spaceHeld, setSpaceHeld] = useState(false)
  const [panning, setPanning] = useState(false)
  const [cursor, setCursor] = useState<Vec | null>(null)
  const [roomDrag, setRoomDrag] = useState<[Vec, Vec] | null>(null)
  const [measure, setMeasure] = useState<[Vec, Vec] | null>(null)
  const [ghost, setGhost] = useState<{ wallId: string; along: number } | null>(null)
  const [lastTool, setLastTool] = useState(tool)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [aiming, setAiming] = useState(false)
  const coarse = useCoarsePointer()
  /** On-screen pixel sizes for handles and hit areas. */
  const ui = coarse
    ? { handle: 10, handleHit: 24, rotateGap: 40, magnet: 18, hit: 28 }
    : { handle: 7, handleHit: 12, rotateGap: 28, magnet: 10, hit: 16 }

  // Tool switch clears tool-specific previews.
  if (lastTool !== tool) {
    setLastTool(tool)
    setCursor(null)
    setRoomDrag(null)
    setMeasure(null)
    setGhost(null)
  }

  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const report = () => {
      const next = { w: el.clientWidth, h: el.clientHeight }
      setSize(next)
      onViewport(next)
    }
    report()
    const ro = new ResizeObserver(report)
    ro.observe(el)
    return () => ro.disconnect()
  }, [onViewport])

  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const r = el.getBoundingClientRect()
      const at = { x: e.clientX - r.left, y: e.clientY - r.top }
      const dy = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY
      const factor = Math.exp(-dy * (e.ctrlKey ? 0.01 : 0.0015))
      setView((v) => zoomAt(v, at, factor))
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [setView])

  useEffect(() => {
    const free = (t: EventTarget | null) =>
      !(t instanceof HTMLElement) || !t.closest('input, textarea, select, button, [contenteditable]')
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Space' && free(e.target)) {
        e.preventDefault()
        spaceDown.current = true
        setSpaceHeld(true)
      }
    }
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        spaceDown.current = false
        setSpaceHeld(false)
      }
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [])

  /* ---------- coordinate helpers ---------- */

  const screenPoint = (e: { clientX: number; clientY: number }): Vec => {
    const r = wrapRef.current!.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  const toWorld = (p: Vec): Vec => {
    const v = viewRef.current
    return { x: (p.x - v.tx) / v.s, y: (p.y - v.ty) / v.s }
  }

  const magnetPoint = (p: Vec, candidates: Vec[], skip?: Vec): Vec | null => {
    let best: Vec | null = null
    let bd = ui.magnet / viewRef.current.s
    for (const q of candidates) {
      if (skip && samePoint(q, skip)) continue
      const dd = dist(p, q)
      if (dd < bd) {
        bd = dd
        best = q
      }
    }
    return best
  }
  const endpoints = (pl: Plan = planRef.current) => pl.walls.flatMap((w) => [w.a, w.b])

  const snapFree = (p: Vec, alt: boolean): Vec => {
    if (!snap || alt) return roundVec(p)
    return magnetPoint(p, [...(draft ? [draft.start] : []), ...endpoints()]) ?? snapToGrid(p, 5)
  }
  const snapFrom = (from: Vec, p: Vec, alt: boolean): Vec => {
    if (alt) return roundVec(p)
    const m = magnetPoint(p, [...(draft ? [draft.start] : []), ...endpoints()])
    if (m) return m
    return snap ? snapSegment(from, p, 15, 5) : roundVec(p)
  }
  const wallCursor = (world: Vec, alt: boolean) => (draft ? snapFrom(draft.last, world, alt) : snapFree(world, alt))

  const nearestWall = (p: Vec): { wall: Wall; along: number } | null => {
    const thr = 18 / viewRef.current.s
    let best: { wall: Wall; along: number } | null = null
    let bd = Infinity
    for (const w of planRef.current.walls) {
      const pr = projectOnSegment(p, w.a, w.b)
      if (pr.distance < Math.max(thr, w.thickness) && pr.distance < bd) {
        bd = pr.distance
        best = { wall: w, along: pr.along }
      }
    }
    return best
  }

  /* ---------- pointer handling ---------- */

  const startPinch = () => {
    const d = drag.current
    // A second finger means zoom: undo whatever the first finger started moving.
    if (d && EDIT_DRAGS.has(d.kind)) edit.cancel()
    setRoomDrag(null)
    setAiming(false)
    const [p1, p2] = [...pointers.current.values()]
    drag.current = {
      kind: 'pinch',
      startDist: Math.max(1, dist(p1, p2)),
      startMid: midpoint(p1, p2),
      startView: viewRef.current,
    }
  }

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if ((e.target as Element).closest('.canvas-ui')) return
    wrapRef.current!.setPointerCapture(e.pointerId)
    const sp = screenPoint(e)
    pointers.current.set(e.pointerId, sp)
    if (pointers.current.size === 2) {
      startPinch()
      return
    }
    if (pointers.current.size > 2) return

    const world = toWorld(sp)
    const hitEl = (e.target as Element).closest<SVGElement>('[data-kind]')
    const hit: Hit = hitEl ? { kind: hitEl.dataset.kind ?? '', id: hitEl.dataset.id ?? '' } : null
    const tap = (panOnly: boolean): Drag => ({
      kind: 'tap',
      start: sp,
      startView: viewRef.current,
      moved: false,
      alt: e.altKey,
      panOnly,
      hit,
    })

    if (e.button === 2) {
      if (draft) onFinishDraft()
      return
    }
    if (e.button === 1 || spaceDown.current) {
      drag.current = tap(true)
      return
    }

    if (tool === 'select') {
      if (hit?.kind === 'rotate' && selection?.kind === 'furniture') {
        const f = plan.furniture.find((x) => x.id === selection.id)
        if (f) {
          edit.begin()
          drag.current = { kind: 'rotate', id: f.id, center: { x: f.x, y: f.y } }
          return
        }
      }
      if (hit?.kind === 'endpoint' && selection?.kind === 'wall') {
        const w = plan.walls.find((x) => x.id === selection.id)
        const end = hitEl?.dataset.end === 'a' ? 'a' : 'b'
        if (w) {
          edit.begin()
          drag.current = { kind: 'endpoint', id: w.id, end, base: plan, fixed: end === 'a' ? w.b : w.a, from: w[end] }
          return
        }
      }
      if (hit?.kind === 'furniture') {
        const f = plan.furniture.find((x) => x.id === hit.id)
        if (f) {
          onSelect({ kind: 'furniture', id: f.id })
          edit.begin()
          drag.current = {
            kind: 'furniture',
            id: f.id,
            startWorld: world,
            startScreen: sp,
            orig: { x: f.x, y: f.y },
            moved: false,
            touch: e.pointerType === 'touch',
          }
          return
        }
      }
      if (hit?.kind === 'label') {
        const l = plan.labels.find((x) => x.id === hit.id)
        if (l) {
          onSelect({ kind: 'label', id: l.id })
          edit.begin()
          drag.current = {
            kind: 'label',
            id: l.id,
            startWorld: world,
            startScreen: sp,
            orig: { x: l.x, y: l.y },
            moved: false,
            touch: e.pointerType === 'touch',
          }
          return
        }
      }
      // On touch, walls and openings must be selected before they can be dragged,
      // so a one-finger pan that starts on a wall does not move it.
      const touchLocked =
        e.pointerType === 'touch' &&
        (hit?.kind === 'wall' || hit?.kind === 'opening') &&
        !(selection?.kind === hit.kind && selection.id === hit.id)
      if (touchLocked) {
        drag.current = tap(false)
        return
      }
      if (hit?.kind === 'opening') {
        const o = plan.openings.find((x) => x.id === hit.id)
        const w = o && plan.walls.find((x) => x.id === o.wallId)
        if (o && w) {
          onSelect({ kind: 'opening', id: o.id })
          edit.begin()
          const along = projectOnSegment(world, w.a, w.b).along
          drag.current = { kind: 'opening', id: o.id, grab: along - openingCenterOffset(o, w) }
          return
        }
      }
      if (hit?.kind === 'wall') {
        onSelect({ kind: 'wall', id: hit.id })
        edit.begin()
        drag.current = { kind: 'wall', id: hit.id, startWorld: world, startScreen: sp, base: plan, moved: false }
        return
      }
      drag.current = tap(false)
      return
    }

    if (tool === 'room') {
      const p = snapFree(world, e.altKey)
      drag.current = { kind: 'room', start: p }
      setRoomDrag([p, p])
      return
    }
    if (tool === 'measure') {
      const p = snapFree(world, e.altKey)
      drag.current = { kind: 'measure', start: p }
      setMeasure([p, p])
      return
    }
    if (tool === 'wall' && e.pointerType !== 'mouse') {
      // Touch: the point follows the finger and is placed on release.
      const p = wallCursor(world, false)
      setCursor(p)
      cursorRef.current = p
      setAiming(true)
      drag.current = { kind: 'aim' }
      return
    }
    // wall (mouse), door, window: a tap acts, a drag pans
    drag.current = tap(false)
  }

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const sp = screenPoint(e)
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, sp)
    const world = toWorld(sp)

    if (tool === 'wall') {
      const p = wallCursor(world, e.altKey)
      setCursor(p)
      cursorRef.current = p
    } else if (tool === 'room' || tool === 'measure') {
      setCursor(snapFree(world, e.altKey))
    } else if (tool === 'door' || tool === 'window') {
      const nw = nearestWall(world)
      setGhost(nw ? { wallId: nw.wall.id, along: nw.along } : null)
    }

    const d = drag.current
    if (!d) return
    const alt = e.altKey
    switch (d.kind) {
      case 'pinch': {
        if (pointers.current.size < 2) return
        const [p1, p2] = [...pointers.current.values()]
        const v0 = d.startView
        const s = clamp((v0.s * dist(p1, p2)) / d.startDist, MIN_SCALE, MAX_SCALE)
        const m = midpoint(p1, p2)
        const wm = { x: (d.startMid.x - v0.tx) / v0.s, y: (d.startMid.y - v0.ty) / v0.s }
        setView({ s, tx: m.x - wm.x * s, ty: m.y - wm.y * s })
        return
      }
      case 'tap': {
        if (!d.moved && dist(sp, d.start) < 5) return
        if (!d.moved) {
          d.moved = true
          setPanning(true)
        }
        setView({ ...d.startView, tx: d.startView.tx + sp.x - d.start.x, ty: d.startView.ty + sp.y - d.start.y })
        return
      }
      case 'aim':
        return
      case 'furniture': {
        if (!d.moved && dist(sp, d.startScreen) < (d.touch ? 6 : 3)) return
        d.moved = true
        const f = planRef.current.furniture.find((x) => x.id === d.id)
        if (!f) return
        let pos = add(d.orig, sub(world, d.startWorld))
        if (snap && !alt) {
          pos = snapToGrid(pos, 5)
          pos = magnetToWalls({ ...f, ...pos }, planRef.current.walls, 12 / viewRef.current.s)
        } else {
          pos = roundVec(pos)
        }
        edit.apply((p) => updateFurniture(p, d.id, pos))
        return
      }
      case 'label': {
        if (!d.moved && dist(sp, d.startScreen) < (d.touch ? 6 : 3)) return
        d.moved = true
        const raw = add(d.orig, sub(world, d.startWorld))
        const pos = snap && !alt ? snapToGrid(raw, 5) : roundVec(raw)
        edit.apply((p) => updateLabel(p, d.id, pos))
        return
      }
      case 'rotate': {
        const raw = rad2deg(Math.atan2(world.y - d.center.y, world.x - d.center.x)) + 90
        const rotation = snap && !alt ? roundTo(raw, 15) : Math.round(raw)
        edit.apply((p) => updateFurniture(p, d.id, { rotation }))
        return
      }
      case 'wall': {
        if (!d.moved && dist(sp, d.startScreen) < 3) return
        d.moved = true
        const raw = sub(world, d.startWorld)
        const delta = snap && !alt ? snapToGrid(raw, 5) : roundVec(raw)
        const base = d.base
        edit.apply(() => translateWall(base, d.id, delta))
        return
      }
      case 'endpoint': {
        let p: Vec
        if (alt) p = roundVec(world)
        else {
          const m = magnetPoint(world, endpoints(d.base), d.from)
          p = m ?? (snap ? snapSegment(d.fixed, world, 15, 5) : roundVec(world))
        }
        const base = d.base
        edit.apply(() => moveEndpoint(base, d.id, d.end, p))
        return
      }
      case 'opening': {
        const o = planRef.current.openings.find((x) => x.id === d.id)
        const w = o && planRef.current.walls.find((x) => x.id === o.wallId)
        if (!o || !w) return
        const L = wallLength(w)
        let off = projectOnSegment(world, w.a, w.b).along - d.grab
        off = snap && !alt ? roundTo(off, 5) : Math.round(off)
        off = clamp(off, o.width / 2, Math.max(o.width / 2, L - o.width / 2))
        edit.apply((p) => updateOpening(p, d.id, { offset: off }))
        return
      }
      case 'room':
        setRoomDrag([d.start, snapFree(world, alt)])
        return
      case 'measure':
        setMeasure([d.start, snapFree(world, alt)])
        return
    }
  }

  const handleTap = (world: Vec, alt: boolean, hit: Hit) => {
    if (tool === 'select') {
      if (hit && (hit.kind === 'wall' || hit.kind === 'opening' || hit.kind === 'furniture' || hit.kind === 'label')) {
        onSelect({ kind: hit.kind, id: hit.id })
      } else onSelect(null)
    }
    else if (tool === 'wall') onWallPoint(wallCursor(world, alt))
    else if (tool === 'door' || tool === 'window') {
      if (hit?.kind === 'opening') {
        onSelect({ kind: 'opening', id: hit.id })
        return
      }
      const nw = nearestWall(world)
      if (nw) onAddOpening(tool, nw.wall.id, nw.along)
    }
  }

  const endPointer = (e: ReactPointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId)
    const d = drag.current
    if (!d) return
    if (d.kind === 'pinch') {
      if (pointers.current.size === 0) drag.current = null
      return
    }
    drag.current = null
    setPanning(false)
    const world = toWorld(screenPoint(e))
    if (d.kind === 'aim') {
      setAiming(false)
      if (e.type === 'pointerup') onWallPoint(wallCursor(world, false))
      return
    }
    if (EDIT_DRAGS.has(d.kind)) {
      edit.commit()
      return
    }
    if (d.kind === 'room') {
      const end = snapFree(world, e.altKey)
      setRoomDrag(null)
      const w = Math.abs(end.x - d.start.x)
      const h = Math.abs(end.y - d.start.y)
      if (w >= 30 && h >= 30) onCreateRoom(Math.min(end.x, d.start.x), Math.min(end.y, d.start.y), w, h)
      return
    }
    if (d.kind === 'measure') {
      setMeasure([d.start, snapFree(world, e.altKey)])
      return
    }
    if (d.kind === 'tap' && !d.moved && !d.panOnly && e.type === 'pointerup') handleTap(world, d.alt, d.hit)
  }

  const onDrop = (e: ReactDragEvent<HTMLDivElement>) => {
    const type = e.dataTransfer.getData('text/x-roomplanner')
    if (!type) return
    e.preventDefault()
    onDropFurniture(type, toWorld(screenPoint(e)))
  }

  /* ---------- render ---------- */

  const s = view.s
  const minorStep = 10 * s >= 7 ? 10 : 50 * s >= 7 ? 50 : 100
  const majorStep = 100 * s >= 24 ? 100 : 500
  const M = majorStep * s
  const m = minorStep * s
  const gridStyle = {
    backgroundImage: [
      'linear-gradient(to right, var(--grid-major) 1px, transparent 1px)',
      'linear-gradient(to bottom, var(--grid-major) 1px, transparent 1px)',
      'linear-gradient(to right, var(--grid-minor) 1px, transparent 1px)',
      'linear-gradient(to bottom, var(--grid-minor) 1px, transparent 1px)',
    ].join(', '),
    backgroundSize: `${M}px ${M}px, ${M}px ${M}px, ${m}px ${m}px, ${m}px ${m}px`,
    backgroundPosition: `${view.tx}px ${view.ty}px`,
  }

  const selFurniture = selection?.kind === 'furniture' ? plan.furniture.find((f) => f.id === selection.id) : undefined
  const selWall = selection?.kind === 'wall' ? plan.walls.find((w) => w.id === selection.id) : undefined
  const selOpening = selection?.kind === 'opening' ? plan.openings.find((o) => o.id === selection.id) : undefined
  const selOpeningWall = selOpening && plan.walls.find((w) => w.id === selOpening.wallId)
  const selLabel = selection?.kind === 'label' ? plan.labels.find((l) => l.id === selection.id) : undefined
  const selLabelBox = selLabel && labelBox(selLabel, s)
  const ghostWall = ghost && (tool === 'door' || tool === 'window') ? plan.walls.find((w) => w.id === ghost.wallId) : undefined

  const scaleBar = [10, 20, 50, 100, 200, 500, 1000, 2000].find((cm) => cm * s >= 64) ?? 2000
  const scaleLabel = scaleBar >= 100 ? `${scaleBar / 100} m` : `${scaleBar} cm`

  const hint =
    tool === 'wall'
      ? draft
        ? draft.wallIds.length === 0
          ? coarse
            ? '끌어서 다음 점을 맞추고 손을 떼세요. 정확한 길이는 아래 패널에서 입력해요.'
            : '다음 점을 누르세요. 숫자를 입력하고 Enter를 누르면 그 길이로 그려져요.'
          : `벽 ${draft.wallIds.length}개. 시작점을 누르면 방이 닫혀요.`
        : coarse
          ? '끌어서 시작점을 맞추고 손을 떼세요. 화면 이동은 두 손가락으로.'
          : '시작점을 누르세요. 이어서 누르는 곳까지 벽이 그려져요.'
      : (coarse ? TOUCH_HINTS : HINTS)[tool]

  const classes = ['canvas', `tool-${tool}`]
  if (panning) classes.push('is-panning')
  if (spaceHeld) classes.push('is-space')

  return (
    <div
      ref={wrapRef}
      className={classes.join(' ')}
      role="application"
      aria-label="도면 편집 화면"
      aria-roledescription="캔버스"
      style={gridStyle}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endPointer}
      onPointerCancel={endPointer}
      onPointerLeave={() => {
        if (!drag.current) {
          setCursor(null)
          setGhost(null)
        }
      }}
      onContextMenu={(e) => e.preventDefault()}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('text/x-roomplanner')) e.preventDefault()
      }}
      onDrop={onDrop}
    >
      <svg className="canvas-svg" width="100%" height="100%">
        <g transform={`translate(${view.tx} ${view.ty}) scale(${s})`}>
          <PlanDrawing plan={plan} s={s} showDims={showDims} collisions={collisions} interactive hitPx={ui.hit} />

          <g className="overlay">
            {selWall && (
              <polygon
                points={wallPolygon(selWall, plan.walls).map((p) => `${p.x},${p.y}`).join(' ')}
                fill={COBALT}
                fillOpacity={0.18}
                stroke={COBALT}
                strokeWidth={2.5}
                vectorEffect={NS}
                pointerEvents="none"
              />
            )}
            {selWall &&
              tool === 'select' &&
              (['a', 'b'] as const).map((end) => (
                <g key={end} className="handle" data-kind="endpoint" data-end={end}>
                  <circle cx={selWall[end].x} cy={selWall[end].y} r={ui.handleHit / s} fill="transparent" />
                  <circle
                    cx={selWall[end].x}
                    cy={selWall[end].y}
                    r={ui.handle / s}
                    fill="#FFFFFF"
                    stroke={COBALT}
                    strokeWidth={2}
                    vectorEffect={NS}
                  />
                </g>
              ))}

            {selOpening && selOpeningWall && (
              <OpeningOutline wall={selOpeningWall} along={openingCenterOffset(selOpening, selOpeningWall)} width={selOpening.width} s={s} />
            )}

            {selFurniture && (
              <g transform={`translate(${selFurniture.x} ${selFurniture.y}) rotate(${selFurniture.rotation})`}>
                <rect
                  x={-selFurniture.w / 2 - 4 / s}
                  y={-selFurniture.d / 2 - 4 / s}
                  width={selFurniture.w + 8 / s}
                  height={selFurniture.d + 8 / s}
                  fill="none"
                  stroke={COBALT}
                  strokeWidth={2}
                  vectorEffect={NS}
                  pointerEvents="none"
                />
                {tool === 'select' && (
                  <>
                    <line
                      x1={0}
                      y1={-selFurniture.d / 2 - 4 / s}
                      x2={0}
                      y2={-selFurniture.d / 2 - (ui.rotateGap - ui.handle) / s}
                      stroke={COBALT}
                      strokeWidth={1.5}
                      vectorEffect={NS}
                      pointerEvents="none"
                    />
                    <g className="handle rotate-handle" data-kind="rotate">
                      <circle cx={0} cy={-selFurniture.d / 2 - ui.rotateGap / s} r={ui.handleHit / s} fill="transparent" />
                      <circle
                        cx={0}
                        cy={-selFurniture.d / 2 - ui.rotateGap / s}
                        r={(ui.handle + 1) / s}
                        fill="#FFFFFF"
                        stroke={COBALT}
                        strokeWidth={2}
                        vectorEffect={NS}
                      />
                      <path
                        d={rotateGlyph(-selFurniture.d / 2 - ui.rotateGap / s, (ui.handle - 3) / s)}
                        fill="none"
                        stroke={COBALT}
                        strokeWidth={1.4}
                        vectorEffect={NS}
                      />
                    </g>
                  </>
                )}
              </g>
            )}

            {selLabel && selLabelBox && (
              <rect
                x={selLabel.x - selLabelBox.w / 2 - 3 / s}
                y={selLabel.y - selLabelBox.h / 2 - 3 / s}
                width={selLabelBox.w + 6 / s}
                height={selLabelBox.h + 6 / s}
                rx={4 / s}
                fill="none"
                stroke={COBALT}
                strokeWidth={2}
                vectorEffect={NS}
                pointerEvents="none"
              />
            )}

            {ghostWall && ghost && (
              <OpeningOutline
                wall={ghostWall}
                along={clamp(ghost.along, (tool === 'door' ? 90 : 120) / 2, Math.max(0, wallLength(ghostWall) - (tool === 'door' ? 90 : 120) / 2))}
                width={tool === 'door' ? 90 : 120}
                s={s}
                ghost
              />
            )}

            {tool === 'wall' && draft && (
              <circle cx={draft.start.x} cy={draft.start.y} r={6 / s} fill="none" stroke={COBALT} strokeWidth={1.5} vectorEffect={NS} />
            )}
            {tool === 'wall' && draft && cursor && !samePoint(cursor, draft.last) && (
              <WallPreview a={draft.last} b={cursor} thickness={wallThickness} s={s} />
            )}
            {(tool === 'wall' || tool === 'room' || tool === 'measure') && cursor && <Crosshair p={cursor} s={s} />}

            {roomDrag && <RoomPreview a={roomDrag[0]} b={roomDrag[1]} s={s} />}
            {measure && <MeasureLine a={measure[0]} b={measure[1]} s={s} />}
          </g>
        </g>
      </svg>

      {hint && (
        <div className="canvas-ui hint">
          <span>{hint}</span>
          {tool === 'wall' && draft && (
            <button type="button" className="hint-action" onClick={onFinishDraft}>
              그리기 끝내기
            </button>
          )}
        </div>
      )}

      {tool === 'wall' && aiming && cursor && (
        <div
          className="length-chip aim-chip"
          style={{
            left: clamp(cursor.x * s + view.tx - 60, 8, Math.max(8, size.w - 128)),
            top: Math.max(8, cursor.y * s + view.ty - 92),
          }}
        >
          {draft ? `${formatCm(dist(draft.last, cursor))} cm` : '시작점'}
        </div>
      )}

      {tool === 'wall' && draft && lengthInput && cursor && (
        <div
          className="length-chip"
          style={{
            left: Math.min(cursor.x * s + view.tx + 18, size.w - 130),
            top: Math.min(cursor.y * s + view.ty + 18, size.h - 40),
          }}
        >
          {lengthInput} cm <kbd>Enter</kbd>
        </div>
      )}

      <div className="scale-bar" aria-hidden="true">
        <span style={{ width: scaleBar * s }} />
        {scaleLabel}
      </div>
    </div>
  )
}

function OpeningOutline({ wall, along, width, s, ghost }: { wall: Wall; along: number; width: number; s: number; ghost?: boolean }) {
  const c = add(wall.a, mul(wallDir(wall), along))
  const [lo, hi] = wallSpan(wall)
  const pad = 3 / s
  return (
    <g transform={`translate(${c.x} ${c.y}) rotate(${wallAngle(wall)})`} pointerEvents="none">
      <rect
        x={-width / 2}
        y={lo - pad}
        width={width}
        height={hi - lo + pad * 2}
        fill={COBALT}
        fillOpacity={ghost ? 0.3 : 0.12}
        stroke={COBALT}
        strokeWidth={2}
        strokeDasharray={ghost ? '5 3' : undefined}
        vectorEffect={NS}
      />
    </g>
  )
}

function Label({ at, text, s, color = COBALT }: { at: Vec; text: string; s: number; color?: string }) {
  return (
    <text
      x={at.x}
      y={at.y}
      fontSize={11.5 / s}
      fontWeight={600}
      fill={color}
      textAnchor="middle"
      dominantBaseline="middle"
      stroke={FLOOR}
      strokeWidth={4 / s}
      paintOrder="stroke"
      strokeLinejoin="round"
      style={{ fontVariantNumeric: 'tabular-nums' }}
    >
      {text}
    </text>
  )
}

function WallPreview({ a, b, thickness, s }: { a: Vec; b: Vec; thickness: number; s: number }) {
  const d = sub(b, a)
  const n = perp(mul(d, 1 / Math.max(1e-6, Math.hypot(d.x, d.y))))
  const h = thickness / 2
  const poly = [add(a, mul(n, -h)), add(b, mul(n, -h)), add(b, mul(n, h)), add(a, mul(n, h))]
  const mid = midpoint(a, b)
  return (
    <g pointerEvents="none">
      <polygon points={poly.map((p) => `${p.x},${p.y}`).join(' ')} fill={INK} fillOpacity={0.35} />
      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={COBALT} strokeWidth={1.5} strokeDasharray="6 4" vectorEffect={NS} />
      <Label at={add(mid, mul(n, -(h + 14 / s)))} text={`${formatCm(dist(a, b))} cm`} s={s} />
    </g>
  )
}

function RoomPreview({ a, b, s }: { a: Vec; b: Vec; s: number }) {
  const x = Math.min(a.x, b.x)
  const y = Math.min(a.y, b.y)
  const w = Math.abs(a.x - b.x)
  const h = Math.abs(a.y - b.y)
  return (
    <g pointerEvents="none">
      <rect x={x} y={y} width={w} height={h} fill={COBALT} fillOpacity={0.08} stroke={COBALT} strokeWidth={2} strokeDasharray="6 4" vectorEffect={NS} />
      {w > 0 && h > 0 && <Label at={{ x: x + w / 2, y: y + h / 2 }} text={`${formatCm(w)} × ${formatCm(h)} cm`} s={s} />}
    </g>
  )
}

function MeasureLine({ a, b, s }: { a: Vec; b: Vec; s: number }) {
  const L = dist(a, b)
  if (L < 0.5) return null
  const n = perp(mul(sub(b, a), 1 / L))
  const t = 6 / s
  const ends = [a, b].map((p) => `M ${p.x + n.x * t} ${p.y + n.y * t} L ${p.x - n.x * t} ${p.y - n.y * t}`).join(' ')
  return (
    <g pointerEvents="none">
      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={COBALT} strokeWidth={2} vectorEffect={NS} />
      <path d={ends} stroke={COBALT} strokeWidth={2} vectorEffect={NS} />
      <Label at={add(midpoint(a, b), mul(n, -14 / s))} text={`${formatCm(L)} cm`} s={s} />
    </g>
  )
}

function Crosshair({ p, s }: { p: Vec; s: number }) {
  const r = 7 / s
  return (
    <g pointerEvents="none">
      <circle cx={p.x} cy={p.y} r={r * 0.45} fill={COBALT} />
      <path d={`M ${p.x - r * 1.8} ${p.y} H ${p.x - r} M ${p.x + r} ${p.y} H ${p.x + r * 1.8} M ${p.x} ${p.y - r * 1.8} V ${p.y - r} M ${p.x} ${p.y + r} V ${p.y + r * 1.8}`} stroke={COBALT} strokeWidth={1.2} vectorEffect={NS} />
    </g>
  )
}

/** Small circular arrow drawn inside the rotate handle. */
function rotateGlyph(cy: number, r: number) {
  const a0 = -Math.PI * 0.85
  const a1 = Math.PI * 0.45
  const p0 = { x: Math.cos(a0) * r, y: cy + Math.sin(a0) * r }
  const p1 = { x: Math.cos(a1) * r, y: cy + Math.sin(a1) * r }
  const tip = r * 0.55
  return `M ${p0.x} ${p0.y} A ${r} ${r} 0 1 1 ${p1.x} ${p1.y} M ${p1.x} ${p1.y} l ${tip} ${-tip * 0.2} M ${p1.x} ${p1.y} l ${tip * 0.1} ${-tip}`
}
