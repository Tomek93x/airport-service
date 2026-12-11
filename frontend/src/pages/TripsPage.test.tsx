import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'

import { renderRoute, signIn } from '@/test/render'
import { api, server } from '@/test/server'

import TripsPage from './TripsPage'

describe('TripsPage', () => {
  beforeEach(signIn)

  it('shows each ticket as a boarding pass with a QR code', async () => {
    renderRoute(<TripsPage />, { path: '/trips', url: '/trips' })
    const passes = await screen.findAllByRole('article')
    expect(passes).toHaveLength(2)
    expect(within(passes[0]).getByText('Anna Nowak')).toBeInTheDocument()
    expect(within(passes[0]).getAllByText('3B').length).toBeGreaterThan(0)
    expect(within(passes[0]).getByRole('img', { name: 'Kod QR biletu 3B' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Nadchodzące (1)' })).toBeChecked()
  })

  it('cancels an order after confirmation', async () => {
    let deleted = false
    server.use(
      http.delete(api('/api/airport/orders/:id/'), ({ params }) => {
        deleted = params.id === '9'
        return new HttpResponse(null, { status: 204 })
      }),
    )
    const { user } = renderRoute(<TripsPage />, { path: '/trips', url: '/trips' })
    await user.click(await screen.findByRole('button', { name: 'Anuluj rezerwację' }))
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog).toHaveTextContent('Bilety (2) zostaną usunięte')
    await user.click(within(dialog).getByRole('button', { name: 'Tak, anuluj' }))
    await waitFor(() => expect(deleted).toBe(true))
    expect(await screen.findByText('Rezerwacja anulowana.')).toBeInTheDocument()
  })

  it('invites to search when there are no trips', async () => {
    server.use(
      http.get(api('/api/airport/orders/'), () => HttpResponse.json({ count: 0, results: [] })),
    )
    renderRoute(<TripsPage />, { path: '/trips', url: '/trips' })
    expect(await screen.findByText('Nie masz jeszcze żadnych podróży')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Znajdź lot' })).toHaveAttribute('href', '/flights')
  })
})
