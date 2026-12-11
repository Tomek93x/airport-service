import { ApiError } from '@/api/client'
import { flightDetail, order } from '@/test/fixtures'

import { seatsTakenFromError, takenSet } from './booking'
import { canCancel, demoGate, isUpcoming, qrPayload } from './tickets'

describe('booking helpers', () => {
  it('reads taken seats from the API conflict answer', () => {
    const error = new ApiError(400, {
      code: ['seat_taken'],
      tickets: ['taken'],
      taken_seats: [
        { flight: '42', row: '3', seat: '2' },
        { flight: '7', row: '1', seat: '1' },
      ],
    })
    expect(seatsTakenFromError(error, 42)).toEqual(['3-2'])
    expect(seatsTakenFromError(new ApiError(400, { tickets: ['bad'] }), 42)).toBeNull()
    expect(seatsTakenFromError(new Error('offline'), 42)).toBeNull()
  })

  it('collects taken seats of a flight', () => {
    expect([...takenSet(flightDetail())]).toEqual(['1-1', '2-3'])
    expect(takenSet(undefined).size).toBe(0)
  })
})

describe('ticket helpers', () => {
  it('splits upcoming and past orders', () => {
    const now = Date.now()
    expect(isUpcoming(order(), now)).toBe(true)
    expect(isUpcoming(order(), now + 7 * 86_400_000)).toBe(false)
    expect(canCancel(order(), now)).toBe(true)
  })

  it('puts the ticket data in the QR payload', () => {
    const ticket = order().tickets[0]
    expect(qrPayload(ticket)).toMatch(/^M1 ANNA NOWAK T101 WAWLHR AS0042 \d{4}-\d{2}-\d{2} 3B$/)
    expect(demoGate(42)).toBe(demoGate(42))
  })
})
