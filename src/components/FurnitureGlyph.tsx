import type { ReactNode } from 'react'
import type { FurnitureShape } from '../catalog'
import { INK } from '../palette'

interface Props {
  shape: FurnitureShape
  w: number
  d: number
  color: string
}

const NS = 'non-scaling-stroke' as const

/** Top-down symbol of a furniture piece, centered at the origin, w along x and d along y. */
export function FurnitureGlyph({ shape, w, d, color }: Props) {
  const hw = w / 2
  const hd = d / 2
  const outline = { fill: color, stroke: INK, strokeWidth: 1.25, vectorEffect: NS }
  const detail = { fill: 'none', stroke: INK, strokeOpacity: 0.5, strokeWidth: 1, vectorEffect: NS }
  const shade = (o: number) => ({ fill: INK, fillOpacity: o })
  const box = (r = 2, extra: ReactNode = null) => (
    <>
      <rect x={-hw} y={-hd} width={w} height={d} rx={Math.min(r, w / 4, d / 4)} {...outline} />
      {extra}
    </>
  )

  switch (shape) {
    case 'bed': {
      const head = Math.min(8, d * 0.06)
      const count = w >= 130 ? 2 : 1
      const gap = 6
      const pw = (w - 12 - gap * (count - 1)) / count
      const ph = Math.min(26, d * 0.14)
      const fold = -hd + d * 0.36
      return box(
        4,
        <>
          <rect x={-hw} y={-hd} width={w} height={head} {...shade(0.22)} />
          {Array.from({ length: count }, (_, i) => (
            <rect
              key={i}
              x={-hw + 6 + i * (pw + gap)}
              y={-hd + head + 5}
              width={pw}
              height={ph}
              rx={5}
              fill="#FFFFFF"
              fillOpacity={0.75}
              {...{ stroke: INK, strokeOpacity: 0.45, strokeWidth: 1, vectorEffect: NS }}
            />
          ))}
          <path d={`M ${-hw} ${fold} H ${hw} M ${-hw} ${fold} L ${-hw + w * 0.3} ${fold + d * 0.1}`} {...detail} />
        </>,
      )
    }
    case 'sofa':
    case 'armchair': {
      const back = Math.min(20, d * 0.26)
      const arm = Math.min(16, w * 0.14)
      const seats = shape === 'armchair' ? 1 : w > 180 ? 3 : 2
      const inner = w - arm * 2
      return box(
        7,
        <>
          <rect x={-hw} y={-hd} width={w} height={back} rx={5} {...detail} {...shade(0.1)} />
          <rect x={-hw} y={-hd} width={arm} height={d} rx={5} {...detail} {...shade(0.1)} />
          <rect x={hw - arm} y={-hd} width={arm} height={d} rx={5} {...detail} {...shade(0.1)} />
          {Array.from({ length: seats - 1 }, (_, i) => {
            const x = -hw + arm + (inner / seats) * (i + 1)
            return <line key={i} x1={x} y1={-hd + back} x2={x} y2={hd - 3} {...detail} />
          })}
        </>,
      )
    }
    case 'table':
      return box(
        3,
        w > 30 && d > 30 ? <rect x={-hw + 5} y={-hd + 5} width={w - 10} height={d - 10} rx={2} {...detail} /> : null,
      )
    case 'roundTable':
      return (
        <>
          <ellipse rx={hw} ry={hd} {...outline} />
          <ellipse rx={Math.max(1, hw - 6)} ry={Math.max(1, hd - 6)} {...detail} />
        </>
      )
    case 'chair':
      return box(6, <rect x={-hw} y={-hd} width={w} height={Math.min(9, d * 0.2)} rx={3} {...shade(0.22)} />)
    case 'drawer':
      return box(
        2,
        <>
          <line x1={-hw} y1={hd - 6} x2={hw} y2={hd - 6} {...detail} />
          <line x1={-w * 0.12} y1={hd - 3} x2={w * 0.12} y2={hd - 3} {...detail} strokeOpacity={0.8} />
        </>,
      )
    case 'bookshelf': {
      const n = Math.max(1, Math.round(w / 40))
      return box(
        1,
        <>
          {Array.from({ length: n - 1 }, (_, i) => {
            const x = -hw + (w / n) * (i + 1)
            return <line key={i} x1={x} y1={-hd} x2={x} y2={hd} {...detail} />
          })}
          <line x1={-hw} y1={-hd + 3} x2={hw} y2={-hd + 3} {...detail} />
        </>,
      )
    }
    case 'wardrobe': {
      const ticks = Math.max(2, Math.floor((w - 16) / 12))
      return box(
        1,
        <>
          <line x1={-hw + 4} y1={0} x2={hw - 4} y2={0} {...detail} strokeDasharray="6 3" />
          {Array.from({ length: ticks }, (_, i) => {
            const x = -hw + 10 + i * 12
            return <line key={i} x1={x - 4} y1={-d * 0.22} x2={x + 4} y2={d * 0.22} {...detail} />
          })}
        </>,
      )
    }
    case 'fridge':
      return box(
        2,
        <>
          <line x1={-hw} y1={hd - 8} x2={hw} y2={hd - 8} {...detail} />
          <line x1={-2} y1={-hd + 6} x2={-2} y2={hd - 8} {...detail} />
        </>,
      )
    case 'counter': {
      const sinkW = Math.min(60, w * 0.35)
      const r = Math.min(9, d * 0.15)
      return box(
        1,
        <>
          <rect x={-hw + 10} y={-hd + 9} width={sinkW} height={d - 18} rx={5} {...detail} fill="#FFFFFF" fillOpacity={0.6} />
          <circle cx={-hw + 10 + sinkW / 2} cy={0} r={2.5} {...detail} />
          <circle cx={hw - 18 - r} cy={-d * 0.15} r={r} {...detail} />
          <circle cx={hw - 18 - r} cy={d * 0.18} r={r} {...detail} />
        </>,
      )
    }
    case 'toilet': {
      const tank = Math.min(18, d * 0.28)
      const ry = (d - tank) / 2
      return (
        <>
          <rect x={-hw} y={-hd} width={w} height={tank} rx={3} {...outline} />
          <ellipse cx={0} cy={-hd + tank + ry} rx={hw * 0.88} ry={ry} {...outline} />
          <ellipse cx={0} cy={-hd + tank + ry * 1.1} rx={hw * 0.55} ry={ry * 0.62} {...detail} />
        </>
      )
    }
    case 'basin':
      return box(
        8,
        <>
          <ellipse cx={0} cy={hd * 0.12} rx={hw * 0.66} ry={hd * 0.6} {...detail} fill="#FFFFFF" fillOpacity={0.6} />
          <circle cx={0} cy={-hd + 6} r={2.5} {...detail} />
        </>,
      )
    case 'bathtub':
      return box(
        6,
        <>
          <rect
            x={-hw + 8}
            y={-hd + 8}
            width={Math.max(1, w - 16)}
            height={Math.max(1, d - 16)}
            rx={Math.min(24, (d - 16) / 2)}
            {...detail}
            fill="#FFFFFF"
            fillOpacity={0.6}
          />
          <circle cx={hw - 22} cy={0} r={3} {...detail} />
        </>,
      )
    case 'shower':
      return box(
        2,
        <>
          <path d={`M ${-hw} ${-hd} L ${hw} ${hd} M ${hw} ${-hd} L ${-hw} ${hd}`} {...detail} strokeOpacity={0.3} />
          <circle r={4} {...detail} fill="#FFFFFF" />
        </>,
      )
    case 'plant': {
      const leaves = 7
      return (
        <>
          <ellipse rx={hw} ry={hd} {...outline} />
          {Array.from({ length: leaves }, (_, i) => {
            const a = (i / leaves) * Math.PI * 2
            return (
              <line key={i} x1={0} y1={0} x2={Math.cos(a) * hw * 0.78} y2={Math.sin(a) * hd * 0.78} {...detail} />
            )
          })}
          <ellipse rx={hw * 0.25} ry={hd * 0.25} {...detail} fill={color} />
        </>
      )
    }
    case 'rug':
      return (
        <>
          <rect
            x={-hw}
            y={-hd}
            width={w}
            height={d}
            rx={2}
            fill={color}
            stroke={INK}
            strokeOpacity={0.35}
            strokeWidth={1}
            vectorEffect={NS}
          />
          <rect
            x={-hw + 8}
            y={-hd + 8}
            width={Math.max(1, w - 16)}
            height={Math.max(1, d - 16)}
            {...detail}
            strokeOpacity={0.3}
            strokeDasharray="4 4"
          />
        </>
      )
    case 'desk':
      return box(2, w >= 60 ? <rect x={-w * 0.2} y={-hd + 6} width={w * 0.4} height={4} rx={1} {...shade(0.35)} /> : null)
    case 'washer': {
      const r = Math.min(hw, hd) * 0.58
      return box(
        4,
        <>
          <line x1={-hw} y1={-hd + 10} x2={hw} y2={-hd + 10} {...detail} />
          <circle cx={0} cy={5} r={r} {...detail} fill="#FFFFFF" fillOpacity={0.6} />
        </>,
      )
    }
    case 'tvStand':
      return box(2, <rect x={-w * 0.4} y={-hd + 3} width={w * 0.8} height={4} rx={1} {...shade(0.75)} />)
    case 'nightstand':
      return box(3, <circle r={Math.min(hw, hd) * 0.45} {...detail} fill="#FFFFFF" fillOpacity={0.7} />)
    case 'box':
    default:
      return box(
        2,
        <path d={`M ${-hw} ${-hd} L ${hw} ${hd} M ${hw} ${-hd} L ${-hw} ${hd}`} {...detail} strokeOpacity={0.2} />,
      )
  }
}
