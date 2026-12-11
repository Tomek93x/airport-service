import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'

import type { Seat } from '@/api/types'
import { seatKey } from '@/lib/seats'

import { SeatMap } from './SeatMap'

function Harness({
  taken = ['1-1', '2-3'],
  onToggle,
}: {
  taken?: string[]
  onToggle?: (seat: Seat) => void
}) {
  const [selected, setSelected] = useState<string[]>([])
  return (
    <SeatMap
      rows={3}
      seatsInRow={4}
      taken={new Set(taken)}
      selected={selected}
      onToggle={(seat) => {
        onToggle?.(seat)
        const key = seatKey(seat)
        setSelected((current) =>
          current.includes(key) ? current.filter((k) => k !== key) : [...current, key],
        )
      }}
    />
  )
}

const cell = (name: RegExp) => screen.getByRole('gridcell', { name })

describe('SeatMap', () => {
  it('renders every seat with its state in the label', () => {
    render(<Harness />)
    expect(screen.getByRole('grid', { name: 'Mapa miejsc' })).toBeInTheDocument()
    expect(screen.getAllByRole('row')).toHaveLength(3)
    expect(screen.getAllByRole('gridcell')).toHaveLength(12)
    expect(cell(/Rząd 1, miejsce A, zajęte/)).toHaveAttribute('aria-disabled', 'true')
    expect(cell(/Rząd 1, miejsce B, wolne/)).toHaveAttribute('aria-selected', 'false')
  })

  it('selects several free seats with the mouse and ignores taken ones', async () => {
    const user = userEvent.setup()
    const onToggle = vi.fn()
    render(<Harness onToggle={onToggle} />)
    await user.click(cell(/Rząd 1, miejsce B/))
    await user.click(cell(/Rząd 3, miejsce D/))
    await user.click(cell(/Rząd 1, miejsce A/))
    expect(onToggle).toHaveBeenCalledTimes(2)
    expect(cell(/Rząd 1, miejsce B, wybrane/)).toHaveAttribute('aria-selected', 'true')
    expect(cell(/Rząd 3, miejsce D, wybrane/)).toBeInTheDocument()
    await user.click(cell(/Rząd 1, miejsce B/))
    expect(cell(/Rząd 1, miejsce B, wolne/)).toHaveAttribute('aria-selected', 'false')
  })

  it('has one tab stop and moves with the arrow keys', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    // the first free seat is the tab stop
    expect(
      screen.getAllByRole('gridcell').filter((node) => node.getAttribute('tabindex') === '0'),
    ).toHaveLength(1)
    await user.tab()
    expect(cell(/Rząd 1, miejsce B/)).toHaveFocus()
    await user.keyboard('{ArrowRight}{ArrowDown}')
    // 2C is taken: focus lands there, Enter does nothing
    expect(cell(/Rząd 2, miejsce C, zajęte/)).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(cell(/Rząd 2, miejsce C, zajęte/)).toHaveAttribute('aria-selected', 'false')
    await user.keyboard('{ArrowRight} ')
    expect(cell(/Rząd 2, miejsce D, wybrane/)).toHaveFocus()
    await user.keyboard('{Home}{Enter}')
    expect(cell(/Rząd 2, miejsce A, wybrane/)).toHaveFocus()
    await user.keyboard('{ArrowUp}{ArrowUp}{ArrowUp}')
    expect(cell(/Rząd 1, miejsce A/)).toHaveFocus()
    await user.keyboard('{End}{PageDown}')
    expect(cell(/Rząd 3, miejsce D/)).toHaveFocus()
  })
})
