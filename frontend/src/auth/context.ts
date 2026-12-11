import { createContext } from 'react'

import type { Me } from '@/api/types'

export type AuthStatus = 'loading' | 'anonymous' | 'authenticated'

export interface AuthContextValue {
  status: AuthStatus
  user: Me | null
  /** One click: a guest account (24 h) that can book seats. */
  startGuest: () => Promise<Me>
  /** Start a guest session unless one exists; data pages call it on entry. */
  ensureSession: () => Promise<void>
  login: (username: string, password: string) => Promise<Me>
  logout: () => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)
