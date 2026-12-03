import { useSyncExternalStore } from 'react'

/** Chrome, Edge and Samsung Internet fire this when the app can be installed. */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export interface InstallState {
  /** The browser offered an install prompt we can show from our own button. */
  canPrompt: boolean
  /** Already running as an installed app. */
  installed: boolean
  /** iPhone or iPad Safari: no prompt, the user adds it from the Share menu. */
  iosManual: boolean
}

const standalone = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true

const isIOS = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

let deferred: BeforeInstallPromptEvent | null = null
let installed = standalone()
let state: InstallState = compute()
const listeners = new Set<() => void>()

function compute(): InstallState {
  return { canPrompt: !!deferred && !installed, installed, iosManual: !installed && isIOS() }
}

function emit() {
  state = compute()
  listeners.forEach((l) => l())
}

window.addEventListener('beforeinstallprompt', (e) => {
  // Keep the event so our own "앱 설치" button can show the prompt later.
  e.preventDefault()
  deferred = e as BeforeInstallPromptEvent
  emit()
})

window.addEventListener('appinstalled', () => {
  deferred = null
  installed = true
  emit()
})

window.matchMedia('(display-mode: standalone)').addEventListener('change', () => {
  installed = standalone()
  emit()
})

export function useInstallState(): InstallState {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => state,
  )
}

/** Shows the browser's install dialog. Resolves true if the user accepted. */
export async function promptInstall(): Promise<boolean> {
  const ev = deferred
  if (!ev) return false
  deferred = null
  emit()
  await ev.prompt()
  const choice = await ev.userChoice
  return choice.outcome === 'accepted'
}

export function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Offline support is optional; the app works without it.
    })
  })
}
