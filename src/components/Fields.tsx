import { useState, type ReactNode } from 'react'
import { formatCm } from '../geometry'
import { MinusIcon, PlusIcon } from './icons'

interface NumberFieldProps {
  label: string
  value: number
  onCommit: (n: number) => void
  suffix?: string
  min?: number
  max?: number
  /** Shows minus and plus buttons on touch layouts. */
  step?: number
  /** Lets other UI focus this field: data-field attribute. */
  fieldKey?: string
}

/** Numeric input that commits on Enter or blur, so typing does not flood the undo history. */
export function NumberField({
  label,
  value,
  onCommit,
  suffix,
  min = -Infinity,
  max = Infinity,
  step,
  fieldKey,
}: NumberFieldProps) {
  const [draft, setDraft] = useState<string | null>(null)
  const text = draft ?? formatCm(value)

  const commit = () => {
    if (draft === null) return
    const n = parseFloat(draft.replace(',', '.'))
    setDraft(null)
    if (Number.isFinite(n)) {
      const v = Math.min(max, Math.max(min, n))
      if (Math.abs(v - value) > 1e-9) onCommit(v)
    }
  }

  const nudge = (dir: 1 | -1) => {
    if (!step) return
    const next = Math.min(max, Math.max(min, Math.round((value + dir * step) * 100) / 100))
    setDraft(null)
    if (next !== value) onCommit(next)
  }

  return (
    <label className="field" data-field={fieldKey}>
      <span className="field-label">{label}</span>
      <span className={`field-box${step ? ' has-steps' : ''}`}>
        {step && (
          <button
            type="button"
            className="step-btn"
            aria-label={`${label} ${step}${suffix ?? ''} 줄이기`}
            onClick={(e) => {
              e.preventDefault()
              nudge(-1)
            }}
          >
            <MinusIcon />
          </button>
        )}
        <input
          inputMode="decimal"
          enterKeyHint="done"
          aria-label={suffix ? `${label} (${suffix})` : label}
          value={text}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              commit()
              e.currentTarget.blur()
            } else if (e.key === 'Escape') {
              setDraft(null)
              e.currentTarget.blur()
            }
          }}
        />
        {suffix && <em>{suffix}</em>}
        {step && (
          <button
            type="button"
            className="step-btn"
            aria-label={`${label} ${step}${suffix ?? ''} 늘리기`}
            onClick={(e) => {
              e.preventDefault()
              nudge(1)
            }}
          >
            <PlusIcon />
          </button>
        )}
      </span>
    </label>
  )
}

export function Section({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="section">
      <header className="section-head">
        <h3>{title}</h3>
        {aside}
      </header>
      {children}
    </section>
  )
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
  label: string
}) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="toggle">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="toggle-track" aria-hidden="true" />
      <span>{label}</span>
    </label>
  )
}
