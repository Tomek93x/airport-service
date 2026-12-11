import { stats } from '@/test/fixtures'

import {
  DEFAULT_SEARCH,
  localTimeToUtc,
  readSearch,
  toApiSearch,
  writeSearch,
} from './searchParams'

describe('search state in the URL', () => {
  it('round-trips through the query string', () => {
    const state = {
      ...DEFAULT_SEARCH,
      from: 'WAW',
      to: 'LHR',
      date: '2026-12-24',
      minSeats: 3,
      sort: 'duration' as const,
      page: 2,
    }
    expect(readSearch(writeSearch(state))).toEqual(state)
    expect(writeSearch(state).toString()).toBe(
      'from=WAW&to=LHR&date=2026-12-24&seats=3&sort=duration&page=2',
    )
  })

  it('drops defaults and rejects junk', () => {
    expect(writeSearch(DEFAULT_SEARCH).toString()).toBe('')
    expect(
      readSearch(
        new URLSearchParams('from=warsaw&date=yesterday&seats=99&sort=price&page=-1&after=25:00'),
      ),
    ).toEqual(DEFAULT_SEARCH)
    expect(readSearch(new URLSearchParams('from=waw')).from).toBe('WAW')
  })

  it('maps airport codes to the name filter of the API', () => {
    const query = toApiSearch(
      { ...DEFAULT_SEARCH, from: 'WAW', to: 'XXX', minSeats: 2 },
      stats.airports,
    )
    expect(query).toMatchObject({
      source: 'Warsaw Chopin Airport',
      destination: 'XXX',
      min_seats: 2,
      ordering: 'departure_time',
    })
    expect(query.page).toBeUndefined()
  })

  it('converts local hours to UTC without wrapping past midnight', () => {
    const value = localTimeToUtc('12:00')
    expect(value).toMatch(/^\d\d:\d\d$/)
    const offset = new Date().getTimezoneOffset()
    if (offset < 0) expect(localTimeToUtc('00:00', new Date(), 'start')).toBe('00:00')
    if (offset > 0) expect(localTimeToUtc('23:59', new Date(), 'end')).toBe('23:59')
  })
})
