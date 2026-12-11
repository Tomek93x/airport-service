import { useCallback, useEffect, useMemo, useSyncExternalStore, type ReactNode } from 'react'

import { ThemeContext, type Theme } from './context'

const STORAGE_KEY = 'airport.theme'
const query = () => window.matchMedia('(prefers-color-scheme: dark)')

// The saved choice and the system setting are external stores: during prerendering and
// hydration React uses the server snapshot ("system", light), then the real values.
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  const media = query()
  media.addEventListener('change', listener)
  return () => {
    listeners.delete(listener)
    media.removeEventListener('change', listener)
  }
}

function stored(): Theme {
  const value = localStorage.getItem(STORAGE_KEY)
  return value === 'light' || value === 'dark' ? value : 'system'
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const theme = useSyncExternalStore<Theme>(subscribe, stored, () => 'system')
  const systemDark = useSyncExternalStore(
    subscribe,
    () => query().matches,
    () => false,
  )

  const resolved = theme === 'system' ? (systemDark ? 'dark' : 'light') : theme

  useEffect(() => {
    document.documentElement.classList.toggle('dark', resolved === 'dark')
    document.documentElement.style.colorScheme = resolved
  }, [resolved])

  const setTheme = useCallback((next: Theme) => {
    if (next === 'system') localStorage.removeItem(STORAGE_KEY)
    else localStorage.setItem(STORAGE_KEY, next)
    listeners.forEach((notify) => notify())
  }, [])

  const value = useMemo(() => ({ theme, resolved, setTheme }), [theme, resolved, setTheme])
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
