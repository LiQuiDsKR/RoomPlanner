import { useState, type ReactNode } from 'react'
import { SWATCHES } from '../catalog'
import { formatArea, formatCm, type Room, wallAngle, wallLength } from '../geometry'
import {
  setWallAngle,
  setWallLength,
  updateFurniture,
  updateLabel,
  updateOpening,
  updateWall,
} from '../ops'
import type { Furniture, Label, Opening, OpeningKind, Plan, Selection, Tool, Wall, WallDraft } from '../types'
import { TemplateForm } from './TemplateForm'
import type { Editor } from './Canvas'
import { NumberField, Section, Segmented, Toggle } from './Fields'
import { CopyIcon, RotateLeftIcon, RotateRightIcon, TrashIcon } from './icons'

interface Props {
  plan: Plan
  selection: Selection
  tool: Tool
  draft: WallDraft | null
  rooms: Room[]
  collisions: Set<string>
  wallThickness: number
  setWallThickness: (n: number) => void
  snap: boolean
  setSnap: (v: boolean) => void
  showDims: boolean
  setShowDims: (v: boolean) => void
  edit: Editor
  onDelete: () => void
  onDuplicate: () => void
  onAddSegment: (deg: number, length: number) => void
  onFinishDraft: () => void
  onQuickRoom: (w: number, h: number) => void
  onAddOpeningOnWall: (kind: OpeningKind, wallId: string) => void
  onAddLabel: () => void
  onLoadTemplate: (code: string) => boolean
}

export function Inspector(props: Props) {
  const { plan, selection } = props
  if (selection?.kind === 'furniture') {
    const f = plan.furniture.find((x) => x.id === selection.id)
    if (f) return <FurnitureInspector f={f} {...props} />
  }
  if (selection?.kind === 'wall') {
    const w = plan.walls.find((x) => x.id === selection.id)
    if (w) return <WallInspector w={w} {...props} />
  }
  if (selection?.kind === 'opening') {
    const o = plan.openings.find((x) => x.id === selection.id)
    const w = o && plan.walls.find((x) => x.id === o.wallId)
    if (o && w) return <OpeningInspector o={o} w={w} {...props} />
  }
  if (selection?.kind === 'label') {
    const l = plan.labels.find((x) => x.id === selection.id)
    if (l) return <LabelInspector l={l} {...props} />
  }
  if (props.tool === 'wall') return <WallToolPanel {...props} />
  return <PlanPanel {...props} />
}

function TextName({
  value,
  edit,
  onChange,
  fieldKey,
  label = '이름',
}: {
  value: string
  edit: Editor
  onChange: (v: string) => void
  fieldKey?: string
  label?: string
}) {
  return (
    <div data-field={fieldKey}>
      <input
        className="name-input"
        value={value}
        maxLength={40}
        enterKeyHint="done"
        onFocus={() => edit.begin()}
        onBlur={() => edit.commit()}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur()
        }}
        aria-label={label}
      />
    </div>
  )
}

function LabelInspector({ l, edit, onDelete }: Props & { l: Label }) {
  return (
    <div className="inspector">
      <h2 className="inspector-title">글자</h2>
      <Section title="내용">
        <TextName
          value={l.text}
          edit={edit}
          fieldKey="label-text"
          label="글자 내용"
          onChange={(text) => edit.apply((p) => updateLabel(p, l.id, { text }))}
        />
        <p className="help">방 이름이나 메모를 적어요. 끌어서 옮길 수 있어요.</p>
      </Section>
      <DangerRow onDelete={onDelete} />
    </div>
  )
}

function DangerRow({ onDelete, label = '삭제', children }: { onDelete: () => void; label?: string; children?: ReactNode }) {
  return (
    <div className="action-row">
      {children}
      <button type="button" className="btn btn-danger" onClick={onDelete}>
        <TrashIcon />
        {label}
      </button>
    </div>
  )
}

function FurnitureInspector({ f, edit, collisions, onDelete, onDuplicate }: Props & { f: Furniture }) {
  const set = (patch: Partial<Furniture>) => edit.apply((p) => updateFurniture(p, f.id, patch))
  return (
    <div className="inspector">
      <TextName value={f.name} edit={edit} onChange={(name) => set({ name })} />
      {collisions.has(f.id) && <p className="notice">다른 가구나 벽과 겹쳐 있어요.</p>}

      <Section title="크기">
        <div className="field-grid">
          <NumberField label="가로" value={f.w} min={5} max={2000} step={5} suffix="cm" fieldKey="furniture-w" onCommit={(w) => set({ w })} />
          <NumberField label="세로" value={f.d} min={5} max={2000} step={5} suffix="cm" onCommit={(d) => set({ d })} />
        </div>
      </Section>

      <Section title="회전">
        <div className="field-grid field-grid-rotate">
          <NumberField label="각도" value={f.rotation} step={15} suffix="°" onCommit={(rotation) => set({ rotation })} />
          <button type="button" className="btn btn-icon" onClick={() => set({ rotation: f.rotation - 90 })} aria-label="왼쪽으로 90도 회전">
            <RotateLeftIcon />
          </button>
          <button type="button" className="btn btn-icon" onClick={() => set({ rotation: f.rotation + 90 })} aria-label="오른쪽으로 90도 회전">
            <RotateRightIcon />
          </button>
        </div>
      </Section>

      <Section title="위치">
        <div className="field-grid">
          <NumberField label="X" value={f.x} step={5} suffix="cm" onCommit={(x) => set({ x })} />
          <NumberField label="Y" value={f.y} step={5} suffix="cm" onCommit={(y) => set({ y })} />
        </div>
      </Section>

      <Section title="색">
        <div className="swatches" role="radiogroup" aria-label="색">
          {SWATCHES.map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={f.color.toLowerCase() === c.toLowerCase()}
              aria-label={c}
              style={{ background: c }}
              onClick={() => set({ color: c })}
            />
          ))}
        </div>
      </Section>

      <DangerRow onDelete={onDelete}>
        <button type="button" className="btn" onClick={onDuplicate}>
          <CopyIcon />
          복제
        </button>
      </DangerRow>
    </div>
  )
}

function WallInspector({ w, edit, onDelete, onAddOpeningOnWall }: Props & { w: Wall }) {
  const sideOptions = [
    { value: 'neg', label: '한쪽' },
    { value: 'center', label: '가운데' },
    { value: 'pos', label: '반대쪽' },
  ] as const
  const sideValue = w.side === 0 ? 'center' : w.side === 1 ? 'pos' : 'neg'
  return (
    <div className="inspector">
      <h2 className="inspector-title">벽</h2>
      <Section title="치수">
        <div className="field-grid">
          <NumberField
            label="길이"
            value={wallLength(w)}
            min={1}
            max={10000}
            step={5}
            suffix="cm"
            fieldKey="wall-length"
            onCommit={(n) => edit.apply((p) => setWallLength(p, w.id, n))}
          />
          <NumberField
            label="두께"
            value={w.thickness}
            min={1}
            max={100}
            step={1}
            suffix="cm"
            onCommit={(thickness) => edit.apply((p) => updateWall(p, w.id, { thickness }))}
          />
          <NumberField
            label="각도"
            value={Math.round(((wallAngle(w) % 360) + 360) % 360 * 10) / 10}
            suffix="°"
            onCommit={(deg) => edit.apply((p) => setWallAngle(p, w.id, deg))}
          />
        </div>
        <p className="help">길이를 바꾸면 끝 쪽에 이어진 벽이 함께 밀려서 방 모양이 유지돼요.</p>
      </Section>

      <Section title="두께 방향">
        <Segmented
          label="두께 방향"
          value={sideValue}
          options={[...sideOptions]}
          onChange={(v) => edit.apply((p) => updateWall(p, w.id, { side: v === 'center' ? 0 : v === 'pos' ? 1 : -1 }))}
        />
        <p className="help">그린 선을 기준으로 벽 두께가 붙는 쪽이에요. 닫힌 방은 자동으로 바깥쪽에 붙어요.</p>
      </Section>

      <Section title="문과 창문">
        <div className="action-row">
          <button type="button" className="btn" onClick={() => onAddOpeningOnWall('door', w.id)}>
            문 달기
          </button>
          <button type="button" className="btn" onClick={() => onAddOpeningOnWall('window', w.id)}>
            창문 달기
          </button>
        </div>
      </Section>

      <DangerRow onDelete={onDelete} label="벽 삭제" />
    </div>
  )
}

function OpeningInspector({ o, w, edit, onDelete }: Props & { o: Opening; w: Wall }) {
  const set = (patch: Partial<Opening>) => edit.apply((p) => updateOpening(p, o.id, patch))
  const L = wallLength(w)
  const fromStart = Math.max(0, Math.min(o.offset, L - o.width / 2) - o.width / 2)
  return (
    <div className="inspector">
      <h2 className="inspector-title">{o.kind === 'door' ? '문' : '창문'}</h2>
      <Section title="종류">
        <Segmented
          label="종류"
          value={o.kind}
          options={[
            { value: 'door', label: '문' },
            { value: 'window', label: '창문' },
          ]}
          onChange={(kind) => set({ kind })}
        />
      </Section>
      <Section title="치수">
        <div className="field-grid">
          <NumberField
            label="폭"
            value={o.width}
            min={20}
            max={Math.max(20, L)}
            step={5}
            suffix="cm"
            fieldKey="opening-width"
            onCommit={(width) => set({ width })}
          />
          <NumberField
            label="벽 끝에서"
            value={fromStart}
            min={0}
            max={Math.max(0, L - o.width)}
            step={5}
            suffix="cm"
            onCommit={(n) => set({ offset: n + o.width / 2 })}
          />
        </div>
        <p className="help">벽 길이 {formatCm(L)}cm. 끌어서 벽을 따라 옮길 수도 있어요.</p>
      </Section>
      {o.kind === 'door' && (
        <Section title="열리는 방향">
          <div className="action-row">
            <button type="button" className="btn" onClick={() => set({ flipSide: !o.flipSide })}>
              안팎 바꾸기
            </button>
            <button type="button" className="btn" onClick={() => set({ flipHinge: !o.flipHinge })}>
              경첩 바꾸기
            </button>
          </div>
        </Section>
      )}
      <DangerRow onDelete={onDelete} />
    </div>
  )
}

function WallToolPanel({ draft, wallThickness, setWallThickness, onAddSegment, onFinishDraft }: Props) {
  const [length, setLength] = useState('300')
  const n = parseFloat(length)
  const valid = Number.isFinite(n) && n > 0
  const dirs = [
    { deg: 0, label: '오른쪽' },
    { deg: 90, label: '아래' },
    { deg: 180, label: '왼쪽' },
    { deg: 270, label: '위' },
  ]
  return (
    <div className="inspector">
      <h2 className="inspector-title">벽 그리기</h2>
      <Section title="새 벽 두께">
        <NumberField label="두께" value={wallThickness} min={1} max={100} suffix="cm" onCommit={setWallThickness} />
      </Section>
      <Section title="길이로 그리기">
        {draft ? (
          <>
            <label className="field">
              <span className="field-label">다음 벽 길이</span>
              <span className="field-box">
                <input inputMode="decimal" value={length} onChange={(e) => setLength(e.target.value)} />
                <em>cm</em>
              </span>
            </label>
            <div className="dir-grid">
              {dirs.map((d) => (
                <button key={d.deg} type="button" className="btn" disabled={!valid} onClick={() => onAddSegment(d.deg, n)}>
                  {d.label}
                </button>
              ))}
            </div>
            <button type="button" className="btn btn-primary btn-block" onClick={onFinishDraft}>
              그리기 끝내기
            </button>
          </>
        ) : (
          <p className="help">캔버스를 눌러 시작점을 찍으면, 여기서 길이와 방향으로 벽을 이어 그릴 수 있어요.</p>
        )}
      </Section>
      <Section title="도움말">
        <ul className="help-list">
          <li>누를 때마다 벽이 이어져요. 시작점을 다시 누르면 방이 닫혀요.</li>
          <li>그리는 중에 숫자를 치고 Enter를 누르면 마우스 방향으로 그 길이만큼 그려져요.</li>
          <li>같은 점을 두 번 누르거나 Esc, 오른쪽 클릭으로 끝내요.</li>
          <li>Alt를 누르고 있으면 스냅 없이 자유롭게 그려요.</li>
        </ul>
      </Section>
    </div>
  )
}

export function QuickRoom({ onQuickRoom }: { onQuickRoom: (w: number, h: number) => void }) {
  const [w, setW] = useState('330')
  const [h, setH] = useState('360')
  const nw = parseFloat(w)
  const nh = parseFloat(h)
  const ok = nw >= 30 && nh >= 30
  return (
    <form
      className="quick-room"
      onSubmit={(e) => {
        e.preventDefault()
        if (ok) onQuickRoom(nw, nh)
      }}
    >
      <div className="field-grid">
        <label className="field">
          <span className="field-label">가로</span>
          <span className="field-box">
            <input inputMode="decimal" value={w} onChange={(e) => setW(e.target.value)} />
            <em>cm</em>
          </span>
        </label>
        <label className="field">
          <span className="field-label">세로</span>
          <span className="field-box">
            <input inputMode="decimal" value={h} onChange={(e) => setH(e.target.value)} />
            <em>cm</em>
          </span>
        </label>
      </div>
      <button type="submit" className="btn btn-primary btn-block" disabled={!ok}>
        방 만들기
      </button>
    </form>
  )
}

function PlanPanel({
  plan,
  rooms,
  tool,
  wallThickness,
  setWallThickness,
  snap,
  setSnap,
  showDims,
  setShowDims,
  onQuickRoom,
  onAddLabel,
  onLoadTemplate,
}: Props) {
  const total = rooms.reduce((sum, r) => sum + r.area, 0)
  return (
    <div className="inspector">
      <h2 className="inspector-title">도면</h2>

      <Section title="방">
        {rooms.length ? (
          <ul className="room-list">
            {rooms.map((r, i) => (
              <li key={i}>
                <span>방 {i + 1}</span>
                <span className="num">{formatArea(r.area)}</span>
              </li>
            ))}
            {rooms.length > 1 && (
              <li className="room-total">
                <span>합계</span>
                <span className="num">{formatArea(total)}</span>
              </li>
            )}
          </ul>
        ) : (
          <p className="help">벽으로 닫힌 공간이 생기면 넓이가 여기 표시돼요.</p>
        )}
      </Section>

      <Section title="템플릿">
        <TemplateForm onLoad={onLoadTemplate} />
      </Section>

      <Section title="크기로 방 추가">
        <QuickRoom onQuickRoom={onQuickRoom} />
        <p className="help">입력한 크기가 방 안쪽 치수가 되고, 벽 두께는 바깥으로 붙어요.</p>
      </Section>

      {tool === 'room' && (
        <Section title="새 벽 두께">
          <NumberField label="두께" value={wallThickness} min={1} max={100} suffix="cm" onCommit={setWallThickness} />
        </Section>
      )}

      <Section title="글자">
        <button type="button" className="btn btn-block-inline" onClick={onAddLabel}>
          방 이름 추가
        </button>
      </Section>

      <Section title="보기">
        <div className="toggles">
          <Toggle checked={snap} onChange={setSnap} label="격자와 벽에 붙이기" />
          <Toggle checked={showDims} onChange={setShowDims} label="벽 치수 보이기" />
        </div>
      </Section>

      <Section title="현황">
        <p className="stats">
          벽 {plan.walls.length}개, 문과 창문 {plan.openings.length}개, 가구 {plan.furniture.length}개
        </p>
      </Section>

      <details className="shortcuts">
        <summary>단축키</summary>
        <dl>
          <dt>V W R D F M</dt>
          <dd>선택, 벽, 사각형 방, 문, 창문, 줄자</dd>
          <dt>Q / E</dt>
          <dd>가구 90도 회전 (Shift는 15도)</dd>
          <dt>방향키</dt>
          <dd>가구 1cm 이동 (Shift는 10cm)</dd>
          <dt>Ctrl+D</dt>
          <dd>가구 복제</dd>
          <dt>Delete</dt>
          <dd>선택한 것 삭제</dd>
          <dt>Ctrl+Z / Ctrl+Shift+Z</dt>
          <dd>실행 취소 / 다시 실행</dd>
          <dt>Space + 끌기</dt>
          <dd>화면 이동</dd>
        </dl>
      </details>
    </div>
  )
}
