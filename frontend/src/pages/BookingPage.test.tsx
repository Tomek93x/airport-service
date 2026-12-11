import { screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'

import { flightDetail } from '@/test/fixtures'
import { renderRoute, signIn } from '@/test/render'
import { api, server } from '@/test/server'

import BookingPage from './BookingPage'

const route = { path: '/flights/:id/book', url: '/flights/42/book' }

async function pickSeatsAndNames(user: ReturnType<typeof renderRoute>['user']) {
  await user.click(await screen.findByRole('gridcell', { name: /Rząd 3, miejsce B, wolne/ }))
  await user.click(screen.getByRole('gridcell', { name: /Rząd 3, miejsce C, wolne/ }))
  await user.click(screen.getByRole('button', { name: /Dalej/ }))
  await user.type(await screen.findByLabelText(/Pasażer na miejscu 3B/), 'Anna Nowak')
  await user.type(screen.getByLabelText(/Pasażer na miejscu 3C/), 'Jan Nowak')
  await user.click(screen.getByRole('button', { name: /Dalej/ }))
}

describe('BookingPage', () => {
  beforeEach(signIn)

  it('validates names and books the seats', async () => {
    let body: unknown
    server.use(
      http.post(api('/api/airport/orders/'), async ({ request }) => {
        body = await request.json()
        return HttpResponse.json(
          { id: 1, created_at: new Date().toISOString(), tickets: [] },
          { status: 201 },
        )
      }),
    )
    const { user, router } = renderRoute(<BookingPage />, route)
    await user.click(await screen.findByRole('gridcell', { name: /Rząd 3, miejsce B, wolne/ }))
    await user.click(screen.getByRole('button', { name: /Dalej/ }))
    const input = await screen.findByLabelText(/Pasażer na miejscu 3B/)
    await user.click(screen.getByRole('button', { name: /Dalej/ }))
    expect(
      await screen.findByText('Podaj imię i nazwisko (co najmniej 3 znaki).'),
    ).toBeInTheDocument()
    expect(input).toHaveAttribute('aria-invalid', 'true')
    await user.type(input, 'Anna Nowak')
    await user.click(screen.getByRole('button', { name: /Dalej/ }))
    expect(await screen.findByText('Miejsce 3B')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Potwierdź rezerwację' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/trips'))
    expect(body).toEqual({
      tickets: [{ flight: 42, row: 3, seat: 2, passenger_name: 'Anna Nowak' }],
    })
  })

  it('refreshes the seat map when a seat was taken meanwhile', async () => {
    let flightRequests = 0
    server.use(
      http.get(api('/api/airport/flights/:id/'), () => {
        flightRequests += 1
        const lost = flightRequests > 1 ? [{ id: 9, row: 3, seat: 2, flight: 42 }] : []
        return HttpResponse.json(
          flightDetail({ taken_places: [...flightDetail().taken_places, ...lost] }),
        )
      }),
      http.post(api('/api/airport/orders/'), () =>
        HttpResponse.json(
          {
            tickets: ['Seat 3B is already taken.'],
            code: ['seat_taken'],
            taken_seats: [{ flight: '42', row: '3', seat: '2' }],
          },
          { status: 400 },
        ),
      ),
    )
    const { user } = renderRoute(<BookingPage />, route)
    await pickSeatsAndNames(user)
    await user.click(screen.getByRole('button', { name: 'Potwierdź rezerwację' }))

    const alert = await screen.findByTestId('seat-conflict')
    expect(alert).toHaveTextContent('Miejsce 3B zostało właśnie zajęte')
    expect(alert).toHaveFocus()
    expect(flightRequests).toBe(2)
    expect(screen.getByRole('gridcell', { name: /Rząd 3, miejsce B, zajęte/ })).toBeInTheDocument()
    // the other seat stays picked, the lost one is dropped
    expect(screen.getByRole('gridcell', { name: /Rząd 3, miejsce C, wybrane/ })).toBeInTheDocument()
    expect(screen.getByText('Wybrano 1 miejsce')).toBeInTheDocument()
  })
})
