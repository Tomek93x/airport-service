import { screen } from '@testing-library/react'

import i18n from '@/i18n'
import { renderRoute, signIn } from '@/test/render'

import FlightPage from './FlightPage'
import NotFoundPage from './NotFoundPage'
import StatsPage from './StatsPage'

vi.mock('@/components/flight/RouteMap', () => ({
  default: ({
    origin,
    destination,
  }: {
    origin: { code: string }
    destination: { code: string }
  }) => (
    <div data-testid="route-map">
      {origin.code}-{destination.code}
    </div>
  ),
}))

describe('FlightPage', () => {
  it('shows the route, the aircraft, the crew and the seat map', async () => {
    signIn()
    renderRoute(<FlightPage />, { path: '/flights/:id', url: '/flights/42' })
    expect(await screen.findByText('Embraer 195 SP-LNA')).toBeInTheDocument()
    expect(screen.getByText('Anna Nowak')).toBeInTheDocument()
    expect(screen.getByText('14 wolnych miejsc')).toBeInTheDocument()
    expect(await screen.findByTestId('route-map')).toHaveTextContent('WAW-LHR')
    expect(screen.getAllByRole('gridcell')).toHaveLength(16)
    expect(screen.getByRole('button', { name: /Dalej: dane pasażerów/ })).toBeDisabled()
  })
})

describe('StatsPage', () => {
  it('shows the totals as tiles', async () => {
    renderRoute(<StatsPage />, { path: '/stats', url: '/stats' })
    expect((await screen.findAllByText('1234'))[0]).toBeInTheDocument()
    expect(screen.getAllByText('42%').length).toBeGreaterThan(0)
    expect(screen.getByRole('heading', { name: 'Najpopularniejsze trasy' })).toBeInTheDocument()
  })
})

describe('NotFoundPage', () => {
  it('speaks the chosen language', async () => {
    await i18n.changeLanguage('en')
    renderRoute(<NotFoundPage />)
    expect(screen.getByRole('heading', { name: 'This flight does not exist' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Home page/ })).toHaveAttribute('href', '/')
    expect(document.documentElement.lang).toBe('en')
  })
})
