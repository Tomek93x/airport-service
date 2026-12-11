import { useSyncExternalStore } from 'react'

const subscribe = () => () => {}

/**
 * false on the server (prerendering) and while React hydrates the prerendered HTML, true
 * afterwards and in pages rendered only in the browser. Values that exist only in the
 * browser (today's date, saved settings) wait for it, so hydration sees the same markup
 * the server wrote.
 */
export function useHydrated() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  )
}
