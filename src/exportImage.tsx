import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { PlanDrawing } from './components/PlanDrawing'
import { boundsOf } from './geometry'
import { planPoints } from './ops'
import { FONT, INK, PAPER } from './palette'
import { downloadBlob, safeFileName } from './storage'
import type { Plan } from './types'

/** Render the plan (without selection or handles) to a PNG and download it. */
export async function exportPlanImage(plan: Plan, showDims: boolean) {
  const b = boundsOf(planPoints(plan)) ?? { minX: 0, minY: 0, maxX: 400, maxY: 300 }
  const pad = 50
  const header = 70
  const minX = b.minX - pad
  const minY = b.minY - pad - header
  const W = b.maxX - b.minX + pad * 2
  const H = b.maxY - b.minY + pad * 2 + header
  const s = Math.min(2.5, 4000 / Math.max(W, H))
  const pxW = Math.round(W * s)
  const pxH = Math.round(H * s)

  const host = document.createElement('div')
  const root = createRoot(host)
  flushSync(() => {
    root.render(
      <svg xmlns="http://www.w3.org/2000/svg" width={pxW} height={pxH} viewBox={`${minX} ${minY} ${W} ${H}`}>
        <rect x={minX} y={minY} width={W} height={H} fill={PAPER} />
        <text x={minX + pad} y={minY + pad + 8 / s} fontFamily={FONT} fontSize={20 / s} fontWeight={600} fill={INK}>
          {plan.name}
        </text>
        <PlanDrawing plan={plan} s={s} showDims={showDims} collisions={new Set()} interactive={false} />
      </svg>,
    )
  })
  const markup = host.innerHTML
  root.unmount()

  const img = new Image()
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`
  await img.decode()
  const canvas = document.createElement('canvas')
  canvas.width = pxW
  canvas.height = pxH
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas unavailable')
  ctx.drawImage(img, 0, 0)
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('png encode failed')
  downloadBlob(blob, `${safeFileName(plan.name)}.png`)
}
