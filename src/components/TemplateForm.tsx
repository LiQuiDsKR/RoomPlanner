import { useState } from 'react'
import { TEMPLATES } from '../templates'

interface Props {
  /** Returns false when no template matches the code. */
  onLoad: (code: string) => boolean
  autoFocus?: boolean
}

/** "템플릿 코드" input: typing a code such as 401 loads that ready-made plan. */
export function TemplateForm({ onLoad, autoFocus }: Props) {
  const [code, setCode] = useState('')
  const [error, setError] = useState(false)
  return (
    <form
      className="template-form"
      onSubmit={(e) => {
        e.preventDefault()
        const ok = onLoad(code)
        setError(!ok)
        if (ok) setCode('')
      }}
    >
      <label className="field">
        <span className="field-label">템플릿 코드</span>
        <span className="template-row">
          <span className="field-box">
            <input
              value={code}
              autoFocus={autoFocus}
              inputMode="text"
              enterKeyHint="go"
              placeholder="예: 401"
              aria-invalid={error}
              aria-describedby="template-hint"
              onChange={(e) => {
                setCode(e.target.value)
                setError(false)
              }}
            />
          </span>
          <button type="submit" className="btn btn-primary" disabled={!code.trim()}>
            불러오기
          </button>
        </span>
      </label>
      <p id="template-hint" className={error ? 'help help-error' : 'help'}>
        {error
          ? '그 코드의 템플릿이 없어요. 사용할 수 있는 코드: ' + TEMPLATES.map((t) => t.code).join(', ')
          : TEMPLATES.map((t) => `${t.code}: ${t.title}`).join(', ')}
      </p>
    </form>
  )
}
