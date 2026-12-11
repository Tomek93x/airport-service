import { http, HttpResponse } from 'msw'

import { api as url, server } from '@/test/server'

import { api, onSessionExpired, tokens } from './client'

describe('API client session', () => {
  it('sends the access token', async () => {
    tokens.set('access-1', 'refresh-1')
    let auth: string | null = null
    server.use(
      http.get(url('/api/auth/me/'), ({ request }) => {
        auth = request.headers.get('Authorization')
        return HttpResponse.json({})
      }),
    )
    await api.GET('/api/auth/me/')
    expect(auth).toBe('Bearer access-1')
  })

  it('refreshes once on 401 and retries the request', async () => {
    tokens.set('expired', 'refresh-1')
    const seen: (string | null)[] = []
    let refreshes = 0
    server.use(
      http.get(url('/api/airport/orders/'), ({ request }) => {
        seen.push(request.headers.get('Authorization'))
        return request.headers.get('Authorization') === 'Bearer fresh'
          ? HttpResponse.json({ count: 0, results: [] })
          : HttpResponse.json({ detail: 'expired' }, { status: 401 })
      }),
      http.post(url('/api/token/refresh/'), () => {
        refreshes += 1
        return HttpResponse.json({ access: 'fresh' })
      }),
    )
    const [first, second] = await Promise.all([
      api.GET('/api/airport/orders/'),
      api.GET('/api/airport/orders/'),
    ])
    expect(first.response.status).toBe(200)
    expect(second.response.status).toBe(200)
    expect(refreshes).toBe(1)
    expect(tokens.access).toBe('fresh')
    expect(seen.filter((value) => value === 'Bearer fresh')).toHaveLength(2)
  })

  it('clears the session when the refresh token is dead', async () => {
    tokens.set('expired', 'dead')
    const expired = vi.fn()
    const stop = onSessionExpired(expired)
    server.use(
      http.get(url('/api/auth/me/'), () => HttpResponse.json({}, { status: 401 })),
      http.post(url('/api/token/refresh/'), () => HttpResponse.json({}, { status: 401 })),
    )
    const result = await api.GET('/api/auth/me/')
    stop()
    expect(result.response.status).toBe(401)
    expect(tokens.refresh).toBeNull()
    expect(expired).toHaveBeenCalledOnce()
  })
})
