import createClient from 'openapi-fetch'

import type { paths } from './schema'

/**
 * JWT session (djangorestframework-simplejwt): a short-lived access token sent as
 * `Authorization: Bearer`, and a refresh token that buys new access tokens.
 *
 * Both are kept in localStorage so a reload keeps the session. The trade-off (readable by
 * scripts on this origin) is accepted for a demo with throwaway guest accounts and a strict
 * Content-Security-Policy; a production airline would use an httpOnly refresh cookie.
 */
/** Same origin as the page: nginx/Ingress (prod) or the Vite proxy (dev) route /api to Django. */
export const API_ORIGIN =
  typeof window === 'undefined' ? 'http://localhost' : window.location.origin
const storage = () => (typeof localStorage === 'undefined' ? null : localStorage)

const ACCESS_KEY = 'airport.access'
const REFRESH_KEY = 'airport.refresh'

export const tokens = {
  get access() {
    return storage()?.getItem(ACCESS_KEY) ?? null
  },
  get refresh() {
    return storage()?.getItem(REFRESH_KEY) ?? null
  },
  set(access: string, refresh?: string) {
    localStorage.setItem(ACCESS_KEY, access)
    if (refresh) localStorage.setItem(REFRESH_KEY, refresh)
  },
  clear() {
    localStorage.removeItem(ACCESS_KEY)
    localStorage.removeItem(REFRESH_KEY)
  },
}

type Listener = () => void
const expiredListeners = new Set<Listener>()

/** Called when the session cannot be refreshed (e.g. the guest account expired). */
export function onSessionExpired(listener: Listener) {
  expiredListeners.add(listener)
  return () => {
    expiredListeners.delete(listener)
  }
}

let refreshing: Promise<boolean> | null = null

/** One refresh at a time: parallel 401s wait for the same request. */
export function refreshAccessToken(baseFetch: typeof fetch = fetch): Promise<boolean> {
  const refresh = tokens.refresh
  if (!refresh) return Promise.resolve(false)
  refreshing ??= baseFetch(`${API_ORIGIN}/api/token/refresh/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh }),
  })
    .then(async (response) => {
      if (!response.ok) return false
      const data = (await response.json()) as { access: string; refresh?: string }
      tokens.set(data.access, data.refresh)
      return true
    })
    .catch(() => false)
    .finally(() => {
      refreshing = null
    })
  return refreshing
}

/** fetch with the access token; on 401 refresh once and retry the same request. */
export function createAuthFetch(baseFetch: typeof fetch = (...args) => fetch(...args)) {
  return async function authFetch(input: Request): Promise<Response> {
    const retry = input.clone()
    const send = (request: Request) => {
      const access = tokens.access
      if (access) request.headers.set('Authorization', `Bearer ${access}`)
      return baseFetch(request)
    }
    const response = await send(input)
    if (response.status !== 401 || !tokens.refresh) return response
    if (await refreshAccessToken(baseFetch)) return send(retry)
    tokens.clear()
    expiredListeners.forEach((listener) => listener())
    return response
  }
}

export const api = createClient<paths>({
  baseUrl: API_ORIGIN,
  fetch: createAuthFetch(),
})

/** Error thrown by query functions; keeps the HTTP status and the parsed body. */
export class ApiError extends Error {
  readonly status: number
  readonly body: unknown

  constructor(status: number, body: unknown) {
    super(`API error ${status}`)
    this.status = status
    this.body = body
  }
}

/** Unwrap an openapi-fetch result: the data, or an ApiError. */
export function unwrap<T>(result: { data?: T; error?: unknown; response: Response }): T {
  if (result.data === undefined || !result.response.ok) {
    throw new ApiError(result.response.status, result.error)
  }
  return result.data
}
