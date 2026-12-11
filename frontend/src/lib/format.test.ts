import { durationMinutes, flightNumber, formatDuration, occupancy, todayIso } from './format'

describe('formatting', () => {
  it('formats flight durations per language', () => {
    expect(durationMinutes('2026-12-01T08:00:00Z', '2026-12-01T10:05:00Z')).toBe(125)
    expect(formatDuration(125, 'pl')).toBe('2 h 05 min')
    expect(formatDuration(125, 'en')).toBe('2h 05m')
    expect(formatDuration(-5, 'en')).toBe('0h 00m')
  })

  it('computes occupancy safely', () => {
    expect(occupancy(100, 25)).toBe(0.75)
    expect(occupancy(0, 0)).toBe(0)
    expect(occupancy(10, 20)).toBe(0)
  })

  it('pads flight numbers and dates', () => {
    expect(flightNumber(42)).toBe('AS 0042')
    expect(todayIso(new Date(2026, 0, 5, 12))).toBe('2026-01-05')
  })
})
