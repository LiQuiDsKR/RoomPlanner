import { useEffect, useRef, useState } from 'react'
import type { Editor } from './Canvas'
import { FileIcon, FitIcon, Logo, RedoIcon, UndoIcon } from './icons'
import { TemplateForm } from './TemplateForm'

interface Props {
  name: string
  edit: Editor
  onRename: (name: string) => void
  canUndo: boolean
  canRedo: boolean
  onUndo: () => void
  onRedo: () => void
  onFit: () => void
  onNew: () => void
  onOpen: (file: File) => void
  onSaveJSON: () => void
  onSaveImage: () => void
  onLoadTemplate: (code: string) => boolean
}

export function TopBar(props: Props) {
  const { name, edit, onRename, canUndo, canRedo, onUndo, onRedo, onFit } = props
  const [menuOpen, setMenuOpen] = useState(false)
  const [showTemplate, setShowTemplate] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!menuOpen) return
    const close = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false)
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('pointerdown', close)
    window.addEventListener('keydown', esc)
    return () => {
      window.removeEventListener('pointerdown', close)
      window.removeEventListener('keydown', esc)
    }
  }, [menuOpen])

  const run = (fn: () => void) => () => {
    setMenuOpen(false)
    fn()
  }

  return (
    <header className="topbar">
      <div className="brand">
        <Logo />
        <span className="brand-name">RoomPlanner</span>
      </div>

      <input
        className="plan-name"
        value={name}
        maxLength={60}
        aria-label="도면 이름"
        onFocus={() => edit.begin()}
        onBlur={() => edit.commit()}
        onChange={(e) => onRename(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur()
        }}
      />

      <div className="top-actions">
        <button type="button" className="icon-btn" onClick={onUndo} disabled={!canUndo} title="실행 취소 (Ctrl+Z)" aria-label="실행 취소">
          <UndoIcon />
        </button>
        <button type="button" className="icon-btn" onClick={onRedo} disabled={!canRedo} title="다시 실행 (Ctrl+Shift+Z)" aria-label="다시 실행">
          <RedoIcon />
        </button>
        <button type="button" className="icon-btn" onClick={onFit} title="도면 전체 보기" aria-label="도면 전체 보기">
          <FitIcon />
        </button>

        <div className="menu" ref={menuRef}>
          <button
            type="button"
            className="icon-btn menu-trigger"
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            onClick={() => {
              setMenuOpen((v) => !v)
              setShowTemplate(false)
            }}
          >
            <FileIcon />
            <span className="menu-label">파일</span>
          </button>
          {menuOpen && (
            <div className="menu-pop" role="menu">
              <button type="button" role="menuitem" onClick={run(props.onNew)}>
                새 도면
              </button>
              <button type="button" role="menuitem" onClick={run(() => fileRef.current?.click())}>
                파일 불러오기
              </button>
              <button
                type="button"
                role="menuitem"
                aria-expanded={showTemplate}
                onClick={() => setShowTemplate((v) => !v)}
              >
                템플릿 코드로 불러오기
              </button>
              {showTemplate && (
                <div className="menu-template">
                  <TemplateForm
                    autoFocus
                    onLoad={(code) => {
                      const ok = props.onLoadTemplate(code)
                      if (ok) setMenuOpen(false)
                      return ok
                    }}
                  />
                </div>
              )}
              <hr />
              <button type="button" role="menuitem" onClick={run(props.onSaveJSON)}>
                도면 파일로 저장 (.json)
              </button>
              <button type="button" role="menuitem" onClick={run(props.onSaveImage)}>
                이미지로 저장 (.png)
              </button>
              <p className="menu-note">작업 내용은 이 브라우저에 자동 저장돼요.</p>
            </div>
          )}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) props.onOpen(file)
            e.target.value = ''
          }}
        />
      </div>
    </header>
  )
}
