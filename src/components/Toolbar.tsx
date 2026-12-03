import type { ReactNode } from 'react'
import type { Tool } from '../types'
import {
  DimensionIcon,
  DoorIcon,
  MagnetIcon,
  MeasureIcon,
  MinusIcon,
  PlusIcon,
  RoomIcon,
  SelectIcon,
  WallIcon,
  WindowIcon,
} from './icons'

const TOOLS: { tool: Tool; label: string; key: string; icon: ReactNode }[] = [
  { tool: 'select', label: '선택', key: 'V', icon: <SelectIcon /> },
  { tool: 'wall', label: '벽', key: 'W', icon: <WallIcon /> },
  { tool: 'room', label: '방', key: 'R', icon: <RoomIcon /> },
  { tool: 'door', label: '문', key: 'D', icon: <DoorIcon /> },
  { tool: 'window', label: '창문', key: 'F', icon: <WindowIcon /> },
  { tool: 'measure', label: '줄자', key: 'M', icon: <MeasureIcon /> },
]

interface Props {
  tool: Tool
  setTool: (t: Tool) => void
  snap: boolean
  setSnap: (v: boolean) => void
  showDims: boolean
  setShowDims: (v: boolean) => void
  onZoom: (factor: number) => void
}

export function Toolbar({ tool, setTool, snap, setSnap, showDims, setShowDims, onZoom }: Props) {
  return (
    <nav className="toolbar" aria-label="도구">
      <div className="tool-group">
        {TOOLS.map((t) => (
          <button
            key={t.tool}
            type="button"
            className="tool"
            aria-pressed={tool === t.tool}
            title={`${t.label} (${t.key})`}
            onClick={() => setTool(t.tool)}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>
      <div className="tool-group tool-group-end">
        <button
          type="button"
          className="tool tool-toggle"
          aria-pressed={snap}
          title="격자와 벽에 붙이기"
          onClick={() => setSnap(!snap)}
        >
          <MagnetIcon />
          <span>스냅</span>
        </button>
        <button
          type="button"
          className="tool tool-toggle"
          aria-pressed={showDims}
          title="벽 치수 보이기"
          onClick={() => setShowDims(!showDims)}
        >
          <DimensionIcon />
          <span>치수</span>
        </button>
        <button type="button" className="tool tool-zoom" title="확대" onClick={() => onZoom(1.25)}>
          <PlusIcon />
          <span className="sr-only">확대</span>
        </button>
        <button type="button" className="tool tool-zoom" title="축소" onClick={() => onZoom(0.8)}>
          <MinusIcon />
          <span className="sr-only">축소</span>
        </button>
      </div>
    </nav>
  )
}
