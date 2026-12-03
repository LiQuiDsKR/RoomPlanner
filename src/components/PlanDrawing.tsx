import { memo, useMemo } from 'react'
import { isFloorItem, shapeOf } from '../catalog'
import {
  add,
  findRooms,
  formatArea,
  formatCm,
  furnitureCorners,
  labelSpot,
  mul,
  normalizeDeg,
  openingCenterOffset,
  perp,
  wallAngle,
  wallDir,
  wallLength,
  wallPolygon,
  wallSpan,
} from '../geometry'
import { ALERT, COBALT, FLOOR, FONT, GLASS, INK } from '../palette'
import type { Furniture, Label, Opening, Plan, Vec, Wall } from '../types'
import { FurnitureGlyph } from './FurnitureGlyph'

interface Props {
  plan: Plan
  /** Screen pixels per cm, used to keep labels and hit areas a constant on-screen size. */
  s: number
  showDims: boolean
  collisions: Set<string>
  interactive: boolean
  /** Minimum on-screen thickness (px) of wall and opening hit areas. */
  hitPx?: number
}

const NS = 'non-scaling-stroke' as const
const pts = (list: Vec[]) => list.map((p) => `${p.x},${p.y}`).join(' ')

/** Keep text upright: flip it when it would read upside down. */
function uprightAngle(deg: number) {
  const a = normalizeDeg(deg)
  return a > 90 && a <= 270 ? a - 180 : a
}

export const PlanDrawing = memo(function PlanDrawing({ plan, s, showDims, collisions, interactive, hitPx = 16 }: Props) {
  const rooms = useMemo(() => findRooms(plan.walls), [plan.walls])
  const polygons = useMemo(() => plan.walls.map((w) => ({ w, poly: wallPolygon(w, plan.walls) })), [plan.walls])
  const wallById = useMemo(() => new Map(plan.walls.map((w) => [w.id, w])), [plan.walls])
  const fs = 11 / s
  const rugs = plan.furniture.filter((f) => isFloorItem(f.type))
  const items = plan.furniture.filter((f) => !isFloorItem(f.type))
  const obstacles = useMemo(() => {
    const boxes = plan.furniture.filter((f) => !isFloorItem(f.type)).map((f) => furnitureCorners(f))
    // keep the area text clear of room-name labels too
    for (const l of plan.labels) {
      const { w, h } = labelBox(l, s)
      boxes.push(furnitureCorners({ x: l.x, y: l.y, w: w * 1.6, d: h * 2.2, rotation: 0 }))
    }
    return boxes
  }, [plan.furniture, plan.labels, s])

  return (
    <g fontFamily={FONT}>
      {rooms.map((r, i) => (
        <polygon key={`floor-${i}`} points={pts(r.points)} fill={FLOOR} />
      ))}
      {rugs.map((f) => (
        <FurnitureItem key={f.id} f={f} s={s} colliding={false} />
      ))}

      {rooms.map((r, i) => {
        if (r.area * 10000 * s * s < 9000) return null
        const at = labelSpot(r.points, obstacles, r.centroid)
        return (
          <text
            key={`area-${i}`}
            x={at.x}
            y={at.y}
            fontSize={fs * 1.1}
            fill={INK}
            fillOpacity={0.45}
            textAnchor="middle"
            dominantBaseline="middle"
            fontWeight={500}
            pointerEvents="none"
          >
            {formatArea(r.area)}
          </text>
        )
      })}

      {polygons.map(({ w, poly }) => (
        <polygon
          key={w.id}
          points={pts(poly)}
          fill={INK}
          stroke={INK}
          strokeWidth={0.8}
          vectorEffect={NS}
          data-kind="wall"
          data-id={w.id}
        />
      ))}
      {interactive &&
        plan.walls.map((w) => (
          <line
            key={`hit-${w.id}`}
            x1={w.a.x}
            y1={w.a.y}
            x2={w.b.x}
            y2={w.b.y}
            stroke="transparent"
            strokeWidth={Math.max(w.thickness, hitPx / s)}
            data-kind="wall"
            data-id={w.id}
          />
        ))}

      {plan.openings.map((o) => {
        const w = wallById.get(o.wallId)
        return w ? <OpeningMark key={o.id} o={o} w={w} s={s} hitPx={hitPx} /> : null
      })}

      {showDims && plan.walls.map((w) => <WallDimension key={`dim-${w.id}`} w={w} s={s} />)}

      {items.map((f) => (
        <FurnitureItem key={f.id} f={f} s={s} colliding={collisions.has(f.id)} />
      ))}

      {plan.labels.map((l) => (
        <LabelMark key={l.id} l={l} s={s} />
      ))}
    </g>
  )
})

/** On-screen size of a label, in world units, for hit areas and the selection box. */
export function labelBox(l: Label, s: number) {
  const fs = 12.5 / s
  const w = Math.max(2, [...l.text].reduce((sum, ch) => sum + (/[\u3131-\uD79D]/.test(ch) ? 1 : 0.6), 0)) * fs + 12 / s
  return { fs, w, h: fs * 1.7 }
}

function LabelMark({ l, s }: { l: Label; s: number }) {
  const { fs, w, h } = labelBox(l, s)
  return (
    <g data-kind="label" data-id={l.id}>
      <rect x={l.x - w / 2} y={l.y - h / 2} width={w} height={h} fill="transparent" />
      <text
        x={l.x}
        y={l.y}
        fontSize={fs}
        fontWeight={600}
        fill={INK}
        fillOpacity={0.78}
        textAnchor="middle"
        dominantBaseline="central"
        stroke={FLOOR}
        strokeWidth={4 / s}
        paintOrder="stroke"
        strokeLinejoin="round"
      >
        {l.text}
      </text>
    </g>
  )
}

function FurnitureItem({ f, s, colliding }: { f: Furniture; s: number; colliding: boolean }) {
  const fs = 11 / s
  const showLabel = Math.min(f.w, f.d) * s >= 30 && Math.max(f.w, f.d) * s >= 56
  const nameWidth = f.name.length * fs * 0.95
  const along = nameWidth > f.w * 0.9 && f.d > f.w ? 90 : 0
  const textRot = uprightAngle(f.rotation + along) - f.rotation
  return (
    <g transform={`translate(${f.x} ${f.y}) rotate(${f.rotation})`} data-kind="furniture" data-id={f.id}>
      <FurnitureGlyph shape={shapeOf(f.type)} w={f.w} d={f.d} color={f.color} />
      {colliding && (
        <rect
          x={-f.w / 2}
          y={-f.d / 2}
          width={f.w}
          height={f.d}
          fill={ALERT}
          fillOpacity={0.12}
          stroke={ALERT}
          strokeWidth={2}
          strokeDasharray="6 4"
          vectorEffect={NS}
        />
      )}
      {showLabel && (
        <g transform={`rotate(${textRot})`} pointerEvents="none">
          <text
            y={-fs * 0.15}
            fontSize={fs}
            fontWeight={600}
            fill={INK}
            textAnchor="middle"
            stroke={f.color}
            strokeWidth={3 / s}
            paintOrder="stroke"
            strokeLinejoin="round"
          >
            {f.name}
          </text>
          <text
            y={fs * 1.05}
            fontSize={fs * 0.86}
            fill={INK}
            fillOpacity={0.62}
            textAnchor="middle"
            stroke={f.color}
            strokeWidth={3 / s}
            paintOrder="stroke"
            strokeLinejoin="round"
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {formatCm(f.w)}×{formatCm(f.d)}
          </text>
        </g>
      )}
    </g>
  )
}

function OpeningMark({ o, w, s, hitPx }: { o: Opening; w: Wall; s: number; hitPx: number }) {
  const off = openingCenterOffset(o, w)
  const c = add(w.a, mul(wallDir(w), off))
  const [lo, hi] = wallSpan(w)
  const hw = Math.min(o.width, wallLength(w)) / 2
  const width = hw * 2
  const pad = 0.8
  const hit = Math.max(hi - lo + 8, (hitPx + 2) / s)

  let body
  if (o.kind === 'door') {
    const inner = w.side === 0 ? -1 : -w.side
    const sgn = o.flipSide ? -inner : inner
    const hx = o.flipHinge ? hw : -hw
    const ox = -hx
    const yFace = sgn > 0 ? hi : lo
    const tipY = yFace + sgn * width
    const sweep = hx > 0 !== sgn < 0 ? 1 : 0
    body = (
      <>
        <rect x={-hw} y={lo - pad} width={width} height={hi - lo + pad * 2} fill={FLOOR} />
        <path d={`M ${hx} ${yFace} L ${hx} ${tipY} A ${width} ${width} 0 0 ${sweep} ${ox} ${yFace} Z`} fill={INK} fillOpacity={0.05} />
        <path
          d={`M ${hx} ${tipY} A ${width} ${width} 0 0 ${sweep} ${ox} ${yFace}`}
          fill="none"
          stroke={INK}
          strokeOpacity={0.55}
          strokeWidth={1}
          strokeDasharray="4 3"
          vectorEffect={NS}
        />
        <line x1={hx} y1={yFace} x2={hx} y2={tipY} stroke={INK} strokeWidth={2.2} vectorEffect={NS} />
        <line x1={-hw} y1={lo} x2={-hw} y2={hi} stroke={INK} strokeWidth={1.4} vectorEffect={NS} />
        <line x1={hw} y1={lo} x2={hw} y2={hi} stroke={INK} strokeWidth={1.4} vectorEffect={NS} />
      </>
    )
  } else {
    const mid = (lo + hi) / 2
    body = (
      <>
        <rect x={-hw} y={lo - pad} width={width} height={hi - lo + pad * 2} fill={GLASS} />
        <rect x={-hw} y={lo} width={width} height={hi - lo} fill="none" stroke={INK} strokeWidth={1.2} vectorEffect={NS} />
        <line x1={-hw} y1={mid} x2={hw} y2={mid} stroke={INK} strokeWidth={1} vectorEffect={NS} />
      </>
    )
  }

  return (
    <g transform={`translate(${c.x} ${c.y}) rotate(${wallAngle(w)})`}>
      {body}
      <rect
        x={-hw}
        y={(lo + hi) / 2 - hit / 2}
        width={width}
        height={hit}
        fill="transparent"
        data-kind="opening"
        data-id={o.id}
      />
    </g>
  )
}

function WallDimension({ w, s }: { w: Wall; s: number }) {
  const L = wallLength(w)
  if (L * s < 40) return null
  const d = wallDir(w)
  const n = perp(d)
  const labelSide = w.side === 0 ? -1 : -w.side
  const [lo, hi] = wallSpan(w)
  const face = labelSide > 0 ? hi : lo
  const off = face + labelSide * (15 / s)
  const p1 = add(w.a, mul(n, off))
  const p2 = add(w.b, mul(n, off))
  const tick = 5 / s
  const mid = mul(add(p1, p2), 0.5)
  const fs = 10.5 / s
  const t1a = add(p1, mul(n, tick))
  const t1b = add(p1, mul(n, -tick))
  const t2a = add(p2, mul(n, tick))
  const t2b = add(p2, mul(n, -tick))
  return (
    <g pointerEvents="none">
      <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke={COBALT} strokeOpacity={0.7} strokeWidth={1} vectorEffect={NS} />
      <path
        d={`M ${t1a.x} ${t1a.y} L ${t1b.x} ${t1b.y} M ${t2a.x} ${t2a.y} L ${t2b.x} ${t2b.y}`}
        stroke={COBALT}
        strokeWidth={1.2}
        vectorEffect={NS}
      />
      <text
        transform={`translate(${mid.x} ${mid.y}) rotate(${uprightAngle(wallAngle(w))})`}
        fontSize={fs}
        fontWeight={600}
        fill={COBALT}
        textAnchor="middle"
        dominantBaseline="middle"
        stroke={FLOOR}
        strokeWidth={4 / s}
        paintOrder="stroke"
        strokeLinejoin="round"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {formatCm(L)}
      </text>
    </g>
  )
}
