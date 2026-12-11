import type { Seat } from '@/api/types'

/** Seat letters as airlines print them: no I (looks like 1). */
const LETTERS = 'ABCDEFGHJKLMNOPQRSTUVWXYZ'

export function seatLetter(seat: number) {
  return LETTERS[seat - 1] ?? String(seat)
}

/** "12C" */
export function seatCode({ row, seat }: Seat) {
  return `${row}${seatLetter(seat)}`
}

export function seatKey({ row, seat }: Seat) {
  return `${row}-${seat}`
}

export function parseSeatKey(key: string): Seat | null {
  const match = /^(\d+)-(\d+)$/.exec(key)
  return match ? { row: Number(match[1]), seat: Number(match[2]) } : null
}

/**
 * Seats of a row split into blocks by aisles, as in real cabins: 4 = 2-2, 6 = 3-3,
 * 7 = 2-3-2, 8 = 2-4-2, 9 = 3-3-3, 10 = 3-4-3. Returns block sizes.
 */
export function cabinBlocks(seatsInRow: number): number[] {
  const known: Record<number, number[]> = {
    1: [1],
    2: [1, 1],
    3: [1, 2],
    4: [2, 2],
    5: [2, 3],
    6: [3, 3],
    7: [2, 3, 2],
    8: [2, 4, 2],
    9: [3, 3, 3],
    10: [3, 4, 3],
  }
  if (known[seatsInRow]) return known[seatsInRow]
  const side = Math.floor(seatsInRow / 3)
  return [side, seatsInRow - 2 * side, side]
}

/** Seat numbers (1-based) after which an aisle runs. */
export function aisleAfter(seatsInRow: number): Set<number> {
  const after = new Set<number>()
  let seat = 0
  for (const block of cabinBlocks(seatsInRow).slice(0, -1)) {
    seat += block
    after.add(seat)
  }
  return after
}

/** First free seat, front to back (the seat map's initial tab stop). */
export function firstFreeSeat(rows: number, seatsInRow: number, taken: ReadonlySet<string>): Seat {
  for (let row = 1; row <= rows; row++) {
    for (let seat = 1; seat <= seatsInRow; seat++) {
      if (!taken.has(seatKey({ row, seat }))) return { row, seat }
    }
  }
  return { row: 1, seat: 1 }
}
