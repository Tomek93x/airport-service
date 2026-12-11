import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'

import { flightDetail, flightListItem, guest, order, stats } from './fixtures'

export const api = (path: string) => `${window.location.origin}${path}`

/** Happy-path API; tests override single endpoints with server.use(...). */
export const handlers = [
  http.get(api('/api/airport/stats/'), () => HttpResponse.json(stats)),
  http.post(api('/api/auth/guest/'), () =>
    HttpResponse.json({ access: 'access-1', refresh: 'refresh-1', user: guest }, { status: 201 }),
  ),
  http.get(api('/api/auth/me/'), () => HttpResponse.json(guest)),
  http.get(api('/api/airport/flights/'), () =>
    HttpResponse.json({ count: 1, next: null, previous: null, results: [flightListItem()] }),
  ),
  http.get(api('/api/airport/flights/:id/'), () => HttpResponse.json(flightDetail())),
  http.get(api('/api/airport/orders/'), () =>
    HttpResponse.json({ count: 1, next: null, previous: null, results: [order()] }),
  ),
  http.post(api('/api/airport/orders/'), () => HttpResponse.json(order(), { status: 201 })),
  http.delete(api('/api/airport/orders/:id/'), () => new HttpResponse(null, { status: 204 })),
]

export const server = setupServer(...handlers)
