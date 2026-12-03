import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { findCollisions } from './collisions'
import { Canvas, MIN_SCALE, zoomAt, type Editor } from './components/Canvas'
import { ActionBar } from './components/ActionBar'
import { ChevronIcon } from './components/icons'
import { Inspector, QuickRoom } from './components/Inspector'
import { Library } from './components/Library'
import { TemplateForm } from './components/TemplateForm'
import { findTemplate } from './templates'
import { Toolbar } from './components/Toolbar'
import { TopBar } from './components/TopBar'
import { exportPlanImage } from './exportImage'
import {
  add,
  boundsOf,
  clamp,
  cleanVec,
  deg2rad,
  findRooms,
  formatCm,
  pointAtLength,
  samePoint,
  snapToGrid,
  mul,
  openingCenterOffset,
  wallDir,
  wallLength,
} from './geometry'
import { historyReducer, initHistory } from './history'
import { isPhoneLayout } from './hooks'
import {
  addFurniture,
  addLabel,
  addOpening,
  addWalls,
  deleteSelection,
  updateOpening,
  duplicateFurniture,
  makeFurniture,
  makeOpening,
  nudgeFurniture,
  planPoints,
  rectWalls,
  rotateFurniture,
  selectionExists,
  setLoopSides,
  uid,
} from './ops'
import { downloadPlanJSON, emptyPlan, loadPlan, readPlanFile, savePlan } from './storage'
import type { OpeningKind, Plan, Selection, Tool, Vec, View, Wall, WallDraft } from './types'

type Tab = 'library' | 'inspector'

const TOOL_KEYS: Record<string, Tool> = { v: 'select', w: 'wall', r: 'room', d: 'door', f: 'window', m: 'measure' }

export default function App() {
  const [hist, dispatch] = useReducer(historyReducer, undefined, () => initHistory(loadPlan()))
  const plan = hist.present

  const [tool, setToolState] = useState<Tool>('select')
  const [selection, setSelection] = useState<Selection>(null)
  const [view, setView] = useState<View>({ tx: 0, ty: 0, s: 0.5 })
  const [viewport, setViewport] = useState({ w: 0, h: 0 })
  const [snap, setSnap] = useState(true)
  const [showDims, setShowDims] = useState(true)
  const [draft, setDraft] = useState<WallDraft | null>(null)
  const [lengthInput, setLengthInput] = useState('')
  const [wallThickness, setWallThickness] = useState(10)
  const [tab, setTab] = useState<Tab>('library')
  const [sheetOpen, setSheetOpen] = useState(false)
  const [toast, setToast] = useState<{ id: number; text: string; undo: boolean } | null>(null)
  const cursorRef = useRef<Vec | null>(null)
  const fitted = useRef(false)
  const latestPlan = useRef(plan)

  const edit = useMemo<Editor>(
    () => ({
      apply: (fn) => dispatch({ type: 'apply', fn }),
      begin: () => dispatch({ type: 'begin' }),
      commit: () => dispatch({ type: 'commit' }),
      cancel: () => dispatch({ type: 'cancel' }),
    }),
    [],
  )

  /* ---------- persistence ---------- */

  useEffect(() => {
    latestPlan.current = plan
    const t = setTimeout(() => savePlan(plan), 300)
    return () => clearTimeout(t)
  }, [plan])

  useEffect(() => {
    const flush = () => savePlan(latestPlan.current)
    window.addEventListener('pagehide', flush)
    return () => window.removeEventListener('pagehide', flush)
  }, [])

  /* ---------- derived ---------- */

  const collisions = useMemo(() => findCollisions(plan), [plan])
  const rooms = useMemo(() => findRooms(plan.walls), [plan.walls])
  const sel = selectionExists(plan, selection) ? selection : null

  const notify = (text: string, undo = false) => setToast({ id: Date.now(), text, undo })
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 4000)
    return () => clearTimeout(t)
  }, [toast])

  /* ---------- view ---------- */

  const fitTo = useCallback(
    (p: Plan) => {
      if (!viewport.w || !viewport.h) return
      const b = boundsOf(planPoints(p)) ?? { minX: -40, minY: -40, maxX: 460, maxY: 400 }
      const pad = viewport.w < 600 ? 28 : 72
      const bw = Math.max(100, b.maxX - b.minX)
      const bh = Math.max(100, b.maxY - b.minY)
      const s = clamp(Math.min((viewport.w - pad * 2) / bw, (viewport.h - pad * 2) / bh), MIN_SCALE, 3)
      const cx = (b.minX + b.maxX) / 2
      const cy = (b.minY + b.maxY) / 2
      setView({ s, tx: viewport.w / 2 - cx * s, ty: viewport.h / 2 - cy * s })
    },
    [viewport],
  )

  useEffect(() => {
    if (!fitted.current && viewport.w > 0) {
      fitted.current = true
      fitTo(latestPlan.current)
    }
  }, [viewport, fitTo])

  // When the canvas is resized (panel opened on a phone, window resized), keep its center fixed,
  // or bring the item being edited into view.
  const prevViewport = useRef(viewport)
  const pendingFocus = useRef<Vec | null>(null)
  useEffect(() => {
    const prev = prevViewport.current
    prevViewport.current = viewport
    if (!prev.w || !prev.h || (prev.w === viewport.w && prev.h === viewport.h)) return
    const focus = pendingFocus.current
    pendingFocus.current = null
    if (focus) setView((v) => ({ ...v, tx: viewport.w / 2 - focus.x * v.s, ty: viewport.h / 2 - focus.y * v.s }))
    else setView((v) => ({ ...v, tx: v.tx + (viewport.w - prev.w) / 2, ty: v.ty + (viewport.h - prev.h) / 2 }))
  }, [viewport])

  const viewCenter = (): Vec => ({
    x: (viewport.w / 2 - view.tx) / view.s,
    y: (viewport.h / 2 - view.ty) / view.s,
  })
  const zoomBy = (f: number) => setView((v) => zoomAt(v, { x: viewport.w / 2, y: viewport.h / 2 }, f))

  /* ---------- tools and selection ---------- */

  const setTool = (t: Tool) => {
    setToolState(t)
    setDraft(null)
    setLengthInput('')
    if (t !== 'select') setSelection(null)
    if (t === 'wall') setTab('inspector')
  }

  const select = (s: Selection) => {
    setSelection(s)
    if (s) setTab('inspector')
  }

  /* ---------- editing actions ---------- */

  const addFurnitureAt = (type: string, at?: Vec) => {
    const p = snapToGrid(at ?? viewCenter(), 5)
    const id = uid()
    edit.apply((pl) => addFurniture(pl, makeFurniture(type, p, id)))
    setToolState('select')
    setDraft(null)
    setSelection({ kind: 'furniture', id })
    setTab('inspector')
    setSheetOpen(false)
  }

  const finishDraft = () => {
    setDraft(null)
    setLengthInput('')
  }

  const onWallPoint = (p: Vec) => {
    setLengthInput('')
    if (!draft) {
      setDraft({ start: p, last: p, wallIds: [] })
      return
    }
    if (samePoint(p, draft.last)) {
      finishDraft()
      return
    }
    const closes = draft.wallIds.length >= 2 && samePoint(p, draft.start, 1)
    const end = closes ? draft.start : p
    const wall: Wall = { id: uid(), a: draft.last, b: end, thickness: wallThickness, side: 0 }
    const ids = [...draft.wallIds, wall.id]
    edit.apply((pl) => {
      const next = addWalls(pl, [wall])
      return closes ? setLoopSides(next, ids) : next
    })
    if (closes) {
      setDraft(null)
      notify('방이 닫혔어요. 그린 선이 안쪽 벽면이 되도록 두께를 바깥으로 붙였어요.')
    } else {
      setDraft({ ...draft, last: end, wallIds: ids })
    }
  }

  const closeOrPoint = (p: Vec) => (draft && draft.wallIds.length >= 2 && samePoint(p, draft.start, 1) ? draft.start : p)

  const placeTypedLength = () => {
    if (!draft) return
    const L = parseFloat(lengthInput)
    if (!(L > 0)) return
    const c = cursorRef.current
    const toward = c && !samePoint(c, draft.last) ? c : add(draft.last, { x: 1, y: 0 })
    onWallPoint(closeOrPoint(pointAtLength(draft.last, toward, L, snap ? 15 : 0)))
  }

  const addSegment = (deg: number, L: number) => {
    if (!draft || !(L > 0)) return
    const r = deg2rad(deg)
    onWallPoint(closeOrPoint(cleanVec(add(draft.last, { x: Math.cos(r) * L, y: Math.sin(r) * L }))))
  }

  const onAddOpening = (kind: OpeningKind, wallId: string, along: number) => {
    const w = plan.walls.find((x) => x.id === wallId)
    if (!w) return
    const o = makeOpening(kind, wallId, 0)
    const L = wallLength(w)
    if (L < o.width + 10) o.width = Math.max(20, Math.floor(L * 0.8))
    o.offset = clamp(Math.round(along), o.width / 2, Math.max(o.width / 2, L - o.width / 2))
    edit.apply((p) => addOpening(p, o))
    setSelection({ kind: 'opening', id: o.id })
    setTab('inspector')
  }

  const onAddOpeningOnWall = (kind: OpeningKind, wallId: string) => {
    const w = plan.walls.find((x) => x.id === wallId)
    if (w) onAddOpening(kind, wallId, wallLength(w) / 2)
  }

  const onCreateRoom = (x: number, y: number, w: number, h: number) => {
    const walls = rectWalls(x, y, w, h, wallThickness)
    edit.apply((p) => addWalls(p, walls))
    notify(`${formatCm(w)} × ${formatCm(h)} cm 방을 만들었어요.`)
  }

  const onQuickRoom = (w: number, h: number) => {
    const b = boundsOf(planPoints(plan))
    const x = b ? Math.ceil((b.maxX + 80) / 10) * 10 : 0
    const y = b ? Math.round(b.minY / 10) * 10 + 20 : 0
    const walls = rectWalls(x, y, w, h, wallThickness)
    edit.apply((p) => addWalls(p, walls))
    fitTo(addWalls(plan, walls))
    setSheetOpen(false)
  }

  const deleteSelected = () => {
    if (!sel) return
    edit.apply((p) => deleteSelection(p, sel))
    setSelection(null)
  }

  const duplicateSelected = () => {
    if (sel?.kind !== 'furniture') return
    const id = uid()
    edit.apply((p) => duplicateFurniture(p, sel.id, id))
    setSelection({ kind: 'furniture', id })
  }

  const selectionPoint = (): Vec | null => {
    if (sel?.kind === 'furniture') {
      const f = plan.furniture.find((x) => x.id === sel.id)
      return f ? { x: f.x, y: f.y } : null
    }
    if (sel?.kind === 'wall') {
      const w = plan.walls.find((x) => x.id === sel.id)
      return w ? mul(add(w.a, w.b), 0.5) : null
    }
    if (sel?.kind === 'opening') {
      const o = plan.openings.find((x) => x.id === sel.id)
      const w = o && plan.walls.find((x) => x.id === o.wallId)
      return o && w ? add(w.a, mul(wallDir(w), openingCenterOffset(o, w))) : null
    }
    if (sel?.kind === 'label') {
      const l = plan.labels.find((x) => x.id === sel.id)
      return l ? { x: l.x, y: l.y } : null
    }
    return null
  }

  /** Open the properties panel; on a phone also focus a field and keep the item in view. */
  const openEditor = (field?: string) => {
    const wasOpen = sheetOpen
    flushSync(() => {
      setTab('inspector')
      setSheetOpen(true)
    })
    if (field) {
      // Focus inside the same tap so phones open the keyboard.
      const input = document.querySelector<HTMLInputElement>(`[data-field="${field}"] input`)
      input?.focus()
    }
    const p = selectionPoint()
    if (!p || !isPhoneLayout()) return
    if (wasOpen) setView((v) => ({ ...v, tx: viewport.w / 2 - p.x * v.s, ty: viewport.h / 2 - p.y * v.s }))
    else pendingFocus.current = p
  }

  const flipDoor = (which: 'flipSide' | 'flipHinge') => {
    if (sel?.kind !== 'opening') return
    const o = plan.openings.find((x) => x.id === sel.id)
    if (o) edit.apply((p) => updateOpening(p, o.id, { [which]: !o[which] }))
  }

  const rotateSelected = (by: number) => {
    if (sel?.kind === 'furniture') edit.apply((p) => rotateFurniture(p, sel.id, by))
  }

  const loadNew = (p: Plan, message: string) => {
    dispatch({ type: 'load', plan: p })
    setSelection(null)
    setDraft(null)
    setToolState('select')
    fitTo(p)
    notify(message, true)
  }

  const addLabelAtCenter = () => {
    const p = snapToGrid(viewCenter(), 5)
    const id = uid()
    edit.apply((pl) => addLabel(pl, { id, text: '방 이름', x: p.x, y: p.y }))
    setToolState('select')
    setSelection({ kind: 'label', id })
    setTab('inspector')
  }

  const loadTemplate = (code: string) => {
    const t = findTemplate(code)
    if (!t) return false
    loadNew(t.build(), `템플릿 ${t.code} "${t.title}"을 불러왔어요. 가구는 자유롭게 옮기고 추가하세요.`)
    setSheetOpen(false)
    return true
  }

  const openFile = async (file: File) => {
    const p = await readPlanFile(file)
    if (!p) {
      notify('도면 파일을 읽지 못했어요. RoomPlanner에서 저장한 .json 파일인지 확인해 주세요.')
      return
    }
    loadNew(p, `"${p.name}" 도면을 불러왔어요.`)
  }

  const saveImage = async () => {
    try {
      await exportPlanImage(plan, showDims)
    } catch {
      notify('이미지를 만들지 못했어요. 다시 시도해 주세요.')
    }
  }

  /* ---------- keyboard ---------- */

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target?.closest?.('input, textarea, select, [contenteditable]')) return
      const mod = e.ctrlKey || e.metaKey
      const k = e.key.toLowerCase()

      if (mod && k === 'z') {
        e.preventDefault()
        dispatch({ type: e.shiftKey ? 'redo' : 'undo' })
        return
      }
      if (mod && k === 'y') {
        e.preventDefault()
        dispatch({ type: 'redo' })
        return
      }
      if (mod && k === 'd') {
        e.preventDefault()
        duplicateSelected()
        return
      }
      if (mod) return

      if (tool === 'wall' && draft) {
        if (/^[0-9.]$/.test(e.key)) {
          e.preventDefault()
          setLengthInput((s) => (s + e.key).slice(0, 7))
          return
        }
        if (e.key === 'Backspace' && lengthInput) {
          e.preventDefault()
          setLengthInput((s) => s.slice(0, -1))
          return
        }
        if (e.key === 'Enter') {
          e.preventDefault()
          placeTypedLength()
          return
        }
        if (e.key === 'Escape') {
          if (lengthInput) setLengthInput('')
          else finishDraft()
          return
        }
      }

      if (e.key === 'Escape') {
        if (sel) setSelection(null)
        else if (tool !== 'select') setTool('select')
        return
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (sel) {
          e.preventDefault()
          deleteSelected()
        }
        return
      }
      if (sel?.kind === 'furniture') {
        const step = e.shiftKey ? 10 : 1
        const arrows: Record<string, Vec> = {
          ArrowLeft: { x: -step, y: 0 },
          ArrowRight: { x: step, y: 0 },
          ArrowUp: { x: 0, y: -step },
          ArrowDown: { x: 0, y: step },
        }
        const delta = arrows[e.key]
        if (delta) {
          e.preventDefault()
          edit.apply((p) => nudgeFurniture(p, sel.id, delta))
          return
        }
        if (k === 'q' || k === 'e') {
          rotateSelected((e.shiftKey ? 15 : 90) * (k === 'q' ? -1 : 1))
          return
        }
      }
      const next = TOOL_KEYS[k]
      if (next && !e.altKey) setTool(next)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  /* ---------- render ---------- */

  const empty = plan.walls.length === 0 && plan.furniture.length === 0
  const inspectorLabel = sel ? '속성' : tool === 'wall' ? '벽 그리기' : '도면'
  const selectionLabel = (() => {
    if (sel?.kind === 'furniture') {
      const f = plan.furniture.find((x) => x.id === sel.id)
      return f ? `${f.name} 선택됨` : ''
    }
    if (sel?.kind === 'wall') return '벽 선택됨'
    if (sel?.kind === 'opening') return '문 또는 창문 선택됨'
    if (sel?.kind === 'label') return '글자 선택됨'
    return ''
  })()

  return (
    <div className="app">
      <TopBar
        name={plan.name}
        edit={edit}
        onRename={(name) => edit.apply((p) => ({ ...p, name }))}
        canUndo={hist.past.length > 0}
        canRedo={hist.future.length > 0}
        onUndo={() => dispatch({ type: 'undo' })}
        onRedo={() => dispatch({ type: 'redo' })}
        onFit={() => fitTo(plan)}
        onNew={() => loadNew(emptyPlan(), '새 도면을 시작했어요.')}
        onOpen={openFile}
        onSaveJSON={() => downloadPlanJSON(plan)}
        onSaveImage={saveImage}
        onLoadTemplate={loadTemplate}
        onInstalled={() => notify('앱을 설치했어요. 홈 화면이나 앱 목록에서 RoomPlanner를 여세요.')}
      />

      <Toolbar
        tool={tool}
        setTool={setTool}
        snap={snap}
        setSnap={setSnap}
        showDims={showDims}
        setShowDims={setShowDims}
        onZoom={zoomBy}
      />

      <main className={`stage${sel ? ' has-selection' : ''}`}>
        <Canvas
          plan={plan}
          view={view}
          setView={setView}
          tool={tool}
          selection={sel}
          onSelect={select}
          snap={snap}
          showDims={showDims}
          collisions={collisions}
          draft={draft}
          lengthInput={lengthInput}
          wallThickness={wallThickness}
          edit={edit}
          cursorRef={cursorRef}
          onWallPoint={onWallPoint}
          onFinishDraft={finishDraft}
          onAddOpening={onAddOpening}
          onCreateRoom={onCreateRoom}
          onDropFurniture={(type, at) => addFurnitureAt(type, at)}
          onViewport={setViewport}
        />

        {empty && tool === 'select' && (
          <div className="empty">
            <div className="empty-card">
              <h2>방 크기부터 입력해 보세요</h2>
              <p>줄자로 잰 방 안쪽 치수를 넣으면 벽이 생겨요. 모양이 복잡하면 왼쪽 벽 도구로 직접 그려도 돼요.</p>
              <QuickRoom onQuickRoom={onQuickRoom} />
              <div className="empty-divider">
                <span>또는</span>
              </div>
              <TemplateForm onLoad={loadTemplate} />
            </div>
          </div>
        )}

        <ActionBar
          plan={plan}
          selection={tool === 'select' ? sel : null}
          onRotate={rotateSelected}
          onDuplicate={duplicateSelected}
          onDelete={deleteSelected}
          onEdit={openEditor}
          onAddOpening={onAddOpeningOnWall}
          onFlipDoor={flipDoor}
        />

        <p className="sr-only" aria-live="polite">
          {selectionLabel}
        </p>

        {toast && (
          <div className="toast" role="status" key={toast.id}>
            <span>{toast.text}</span>
            {toast.undo && (
              <button
                type="button"
                onClick={() => {
                  dispatch({ type: 'undo' })
                  setToast(null)
                }}
              >
                되돌리기
              </button>
            )}
          </div>
        )}
      </main>

      <aside className={`panel${sheetOpen ? ' is-open' : ''}`} aria-label="패널">
        <div className="panel-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'library'}
            onClick={() => {
              setTab('library')
              setSheetOpen(true)
            }}
          >
            가구 추가
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'inspector'}
            onClick={() => {
              setTab('inspector')
              setSheetOpen(true)
            }}
          >
            {inspectorLabel}
          </button>
          <button
            type="button"
            className="sheet-toggle"
            aria-label={sheetOpen ? '패널 접기' : '패널 펼치기'}
            onClick={() => setSheetOpen((v) => !v)}
          >
            <ChevronIcon up={!sheetOpen} />
          </button>
        </div>

        <div className="panel-body">
          {tab === 'library' ? (
            <Library onAdd={(type) => addFurnitureAt(type)} />
          ) : (
            <Inspector
              plan={plan}
              selection={sel}
              tool={tool}
              draft={draft}
              rooms={rooms}
              collisions={collisions}
              wallThickness={wallThickness}
              setWallThickness={setWallThickness}
              snap={snap}
              setSnap={setSnap}
              showDims={showDims}
              setShowDims={setShowDims}
              edit={edit}
              onDelete={deleteSelected}
              onDuplicate={duplicateSelected}
              onAddSegment={addSegment}
              onFinishDraft={finishDraft}
              onQuickRoom={onQuickRoom}
              onAddOpeningOnWall={onAddOpeningOnWall}
              onAddLabel={addLabelAtCenter}
              onLoadTemplate={loadTemplate}
            />
          )}
        </div>
      </aside>
    </div>
  )
}
