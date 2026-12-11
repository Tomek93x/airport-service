import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from '@/lib/toast'

import { api, ApiError, onSessionExpired, tokens, unwrap } from '@/api/client'
import type { Me } from '@/api/types'

import { AuthContext, type AuthStatus } from './context'

async function fetchMe(): Promise<Me> {
  return unwrap(await api.GET('/api/auth/me/'))
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [user, setUser] = useState<Me | null>(null)
  const [status, setStatus] = useState<AuthStatus>(tokens.refresh ? 'loading' : 'anonymous')
  const pendingGuest = useRef<Promise<Me> | null>(null)

  const signOut = useCallback(() => {
    tokens.clear()
    setUser(null)
    setStatus('anonymous')
    queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== 'stats' })
  }, [queryClient])

  useEffect(() => {
    if (!tokens.refresh) return
    fetchMe()
      .then((me) => {
        setUser(me)
        setStatus('authenticated')
      })
      .catch(() => signOut())
  }, [signOut])

  useEffect(
    () =>
      onSessionExpired(() => {
        signOut()
        toast.info(t('auth.expired'))
      }),
    [signOut, t],
  )

  const startGuest = useCallback(() => {
    pendingGuest.current ??= api
      .POST('/api/auth/guest/')
      .then((result) => {
        const data = unwrap(result)
        tokens.set(data.access, data.refresh)
        setUser(data.user)
        setStatus('authenticated')
        return data.user
      })
      .finally(() => {
        pendingGuest.current = null
      })
    return pendingGuest.current
  }, [])

  const ensureSession = useCallback(async () => {
    if (status !== 'anonymous') return
    try {
      await startGuest()
      toast.success(t('auth.guestStarted'))
    } catch (error) {
      toast.error(
        error instanceof ApiError && error.status === 429
          ? t('errors.rateLimited')
          : t('errors.generic'),
      )
    }
  }, [startGuest, status, t])

  const login = useCallback(async (username: string, password: string) => {
    const { access, refresh } = unwrap(
      await api.POST('/api/token/', { body: { username, password } }),
    )
    tokens.set(access, refresh)
    const me = await fetchMe()
    setUser(me)
    setStatus('authenticated')
    return me
  }, [])

  const value = useMemo(
    () => ({ status, user, startGuest, ensureSession, login, logout: signOut }),
    [status, user, startGuest, ensureSession, login, signOut],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
