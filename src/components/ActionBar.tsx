import type { ReactNode } from 'react'
import { formatCm, wallLength } from '../geometry'
import type { OpeningKind, Plan, Selection } from '../types'
import {
  CopyIcon,
  DoorIcon,
  EditIcon,
  FlipIcon,
  MeasureIcon,
  RotateLeftIcon,
  RotateRightIcon,
  TrashIcon,
  WindowIcon,
} from './icons'

interface Props {
  plan: Plan
  selection: Selection
  onRotate: (by: number) => void
  onDuplicate: () => void
  onDelete: () => void
  onEdit: (field?: string) => void
  onAddOpening: (kind: OpeningKind, wallId: string) => void
  onFlipDoor: (which: 'flipSide' | 'flipHinge') => void
}

function Act({ icon, label, onClick, danger }: { icon: ReactNode; label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button type="button" className={`act${danger ? ' act-danger' : ''}`} onClick={onClick}>
      {icon}
      <span>{label}</span>
    </button>
  )
}

/** Big, thumb-sized actions for the current selection (phone layout only). */
export function ActionBar({ plan, selection, onRotate, onDuplicate, onDelete, onEdit, onAddOpening, onFlipDoor }: Props) {
  if (!selection) return null
  let title = ''
  let actions: ReactNode = null

  if (selection.kind === 'furniture') {
    const f = plan.furniture.find((x) => x.id === selection.id)
    if (!f) return null
    title = `${f.name} ${formatCm(f.w)}×${formatCm(f.d)}`
    actions = (
      <>
        <Act icon={<RotateLeftIcon />} label="왼쪽" onClick={() => onRotate(-90)} />
        <Act icon={<RotateRightIcon />} label="오른쪽" onClick={() => onRotate(90)} />
        <Act icon={<CopyIcon />} label="복제" onClick={onDuplicate} />
        <Act icon={<EditIcon />} label="크기" onClick={() => onEdit('furniture-w')} />
        <Act icon={<TrashIcon />} label="삭제" onClick={onDelete} danger />
      </>
    )
  } else if (selection.kind === 'wall') {
    const w = plan.walls.find((x) => x.id === selection.id)
    if (!w) return null
    title = `벽 ${formatCm(wallLength(w))}cm`
    actions = (
      <>
        <Act icon={<MeasureIcon />} label="길이" onClick={() => onEdit('wall-length')} />
        <Act icon={<DoorIcon />} label="문 달기" onClick={() => onAddOpening('door', w.id)} />
        <Act icon={<WindowIcon />} label="창문 달기" onClick={() => onAddOpening('window', w.id)} />
        <Act icon={<TrashIcon />} label="삭제" onClick={onDelete} danger />
      </>
    )
  } else if (selection.kind === 'label') {
    const l = plan.labels.find((x) => x.id === selection.id)
    if (!l) return null
    title = `글자 "${l.text}"`
    actions = (
      <>
        <Act icon={<EditIcon />} label="글자 수정" onClick={() => onEdit('label-text')} />
        <Act icon={<TrashIcon />} label="삭제" onClick={onDelete} danger />
      </>
    )
  } else {
    const o = plan.openings.find((x) => x.id === selection.id)
    if (!o) return null
    title = `${o.kind === 'door' ? '문' : '창문'} 폭 ${formatCm(o.width)}cm`
    actions = (
      <>
        {o.kind === 'door' && (
          <>
            <Act icon={<FlipIcon />} label="안팎" onClick={() => onFlipDoor('flipSide')} />
            <Act icon={<FlipIcon horizontal />} label="경첩" onClick={() => onFlipDoor('flipHinge')} />
          </>
        )}
        <Act icon={<EditIcon />} label="폭과 위치" onClick={() => onEdit('opening-width')} />
        <Act icon={<TrashIcon />} label="삭제" onClick={onDelete} danger />
      </>
    )
  }

  return (
    <div className="action-bar" role="toolbar" aria-label={`${title} 편집`}>
      <p className="action-title">{title}</p>
      <div className="action-row-big">{actions}</div>
    </div>
  )
}
