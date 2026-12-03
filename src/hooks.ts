import { useSyncExternalStore } from 'react'

function subscribeTo(query: string) {
  return (cb: () => void) => {
    const mq = window.matchMedia(query)
    mq.addEventListener('change', cb)
    return () => mq.removeEventListener('change', cb)
  }
}

export function useMediaQuery(query: string) {
  return useSyncExternalStore(
    subscribeTo(query),
    () => window.matchMedia(query).matches,
    () => false,
  )
}

/** Touch screens: bigger handles, hit areas and snap distances. */
export const useCoarsePointer = () => useMediaQuery('(pointer: coarse)')

export const PHONE_QUERY = '(max-width: 760px)'
export const isPhoneLayout = () => window.matchMedia(PHONE_QUERY).matches
