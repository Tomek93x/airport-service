import { screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'

import { flightListItem } from '@/test/fixtures'
import { renderRoute, signIn } from '@/test/render'
import { api, server } from '@/test/server'

import SearchPage from './SearchPage'

describe('SearchPage', () => {
  it('starts a guest session and lists flights with duration and occupancy', async () => {
    let query: URLSearchParams | null = null
    server.use(
      http.get(api('/api/airport/flights/'), ({ request }) => {
        query = new URL(request.url).searchParams
        return HttpResponse.json({
          count: 1,
          next: null,
          previous: null,
          results: [flightListItem()],
        })
      }),
    )
    renderRoute(<SearchPage />, {
      path: '/flights',
      url: '/flights?from=WAW&to=LHR&seats=2&sort=duration',
    })

    const card = await screen.findByRole('link', { name: /Warsaw – London/ })
    expect(within(card).getByText('AS 0042')).toBeInTheDocument()
    expect(within(card).getByText('2 h 30 min')).toBeInTheDocument()
    expect(within(card).getByText('120 wolnych miejsc')).toBeInTheDocument()
    expect(within(card).getByRole('meter', { name: 'Zajętość: 35%' })).toHaveAttribute(
      'aria-valuenow',
      '35',
    )
    expect(screen.getByText('1 lot')).toBeInTheDocument()
    expect(card).toHaveAttribute('href', '/flights/42')
    expect(localStorage.getItem('airport.refresh')).toBe('refresh-1')
    expect(Object.fromEntries(query!)).toMatchObject({
      source: 'Warsaw Chopin Airport',
      destination: 'London Heathrow Airport',
      min_seats: '2',
      ordering: 'duration',
      upcoming: 'true',
    })
  })

  it('shows a friendly empty state', async () => {
    signIn()
    server.use(
      http.get(api('/api/airport/flights/'), () =>
        HttpResponse.json({ count: 0, next: null, previous: null, results: [] }),
      ),
    )
    renderRoute(<SearchPage />, { path: '/flights', url: '/flights?date=2026-12-24' })
    expect(await screen.findByText('Brak lotów dla tych filtrów')).toBeInTheDocument()
  })

  it('explains rate limits in the error state', async () => {
    signIn()
    server.use(http.get(api('/api/airport/flights/'), () => HttpResponse.json({}, { status: 429 })))
    renderRoute(<SearchPage />, { path: '/flights', url: '/flights' })
    expect(await screen.findByRole('alert')).toHaveTextContent('Za dużo zapytań')
    expect(screen.getByRole('button', { name: 'Spróbuj ponownie' })).toBeInTheDocument()
  })
})
