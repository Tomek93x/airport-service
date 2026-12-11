import {
  aisleAfter,
  cabinBlocks,
  firstFreeSeat,
  parseSeatKey,
  seatCode,
  seatKey,
  seatLetter,
} from './seats'

describe('seat letters', () => {
  it('skips I like airlines do', () => {
    expect([1, 8, 9, 10].map(seatLetter)).toEqual(['A', 'H', 'J', 'K'])
  })

  it('builds codes and keys both ways', () => {
    expect(seatCode({ row: 12, seat: 3 })).toBe('12C')
    expect(seatKey({ row: 12, seat: 3 })).toBe('12-3')
    expect(parseSeatKey('12-3')).toEqual({ row: 12, seat: 3 })
    expect(parseSeatKey('12C')).toBeNull()
  })
})

describe('cabin layout', () => {
  it.each([
    [4, [2, 2], [2]],
    [6, [3, 3], [3]],
    [9, [3, 3, 3], [3, 6]],
    [10, [3, 4, 3], [3, 7]],
    [12, [4, 4, 4], [4, 8]],
  ])('%i seats in a row -> blocks %j, aisles after %j', (seats, blocks, aisles) => {
    expect(cabinBlocks(seats)).toEqual(blocks)
    expect(cabinBlocks(seats).reduce((a, b) => a + b)).toBe(seats)
    expect([...aisleAfter(seats)]).toEqual(aisles)
  })

  it('finds the first free seat front to back', () => {
    expect(firstFreeSeat(2, 2, new Set(['1-1', '1-2']))).toEqual({ row: 2, seat: 1 })
    expect(firstFreeSeat(1, 1, new Set(['1-1']))).toEqual({ row: 1, seat: 1 })
  })
})
