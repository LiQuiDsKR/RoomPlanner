import type { Plan } from './types'

/**
 * Undo/redo history. A drag or other continuous edit runs between `begin` and
 * `commit`, so the whole gesture becomes one undo step.
 */
export interface HistoryState {
  past: Plan[]
  present: Plan
  future: Plan[]
  base: Plan | null
}

export type HistoryAction =
  | { type: 'apply'; fn: (p: Plan) => Plan }
  | { type: 'begin' }
  | { type: 'commit' }
  | { type: 'cancel' }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'load'; plan: Plan }

const LIMIT = 200

export function initHistory(plan: Plan): HistoryState {
  return { past: [], present: plan, future: [], base: null }
}

export function historyReducer(s: HistoryState, a: HistoryAction): HistoryState {
  switch (a.type) {
    case 'apply': {
      const next = a.fn(s.present)
      if (next === s.present) return s
      if (s.base) return { ...s, present: next }
      return { past: [...s.past, s.present].slice(-LIMIT), present: next, future: [], base: null }
    }
    case 'begin':
      return s.base ? s : { ...s, base: s.present }
    case 'commit': {
      if (!s.base) return s
      if (s.base === s.present) return { ...s, base: null }
      return { past: [...s.past, s.base].slice(-LIMIT), present: s.present, future: [], base: null }
    }
    case 'cancel':
      return s.base ? { ...s, present: s.base, base: null } : s
    case 'undo': {
      if (s.base || !s.past.length) return s
      const prev = s.past[s.past.length - 1]
      return { past: s.past.slice(0, -1), present: prev, future: [s.present, ...s.future], base: null }
    }
    case 'redo': {
      if (s.base || !s.future.length) return s
      const [next, ...rest] = s.future
      return { past: [...s.past, s.present], present: next, future: rest, base: null }
    }
    case 'load':
      return { past: [...s.past, s.present].slice(-LIMIT), present: a.plan, future: [], base: null }
  }
}
