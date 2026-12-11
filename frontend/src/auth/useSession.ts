import { useEffect } from 'react'

import { useAuth } from './useAuth'

/** Pages with flight data need a token: open a guest session silently if there is none. */
export function useSession() {
  const auth = useAuth()
  const { status, ensureSession } = auth
  useEffect(() => {
    if (status === 'anonymous') void ensureSession()
  }, [status, ensureSession])
  return auth
}
