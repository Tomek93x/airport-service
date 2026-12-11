import { bearing, distanceKm, greatCircle } from './geo'

const WAW: [number, number] = [52.1657, 20.9671]
const JFK: [number, number] = [40.6413, -73.7781]

describe('great circle', () => {
  it('starts and ends at the airports', () => {
    const path = greatCircle(WAW, JFK, 32)
    expect(path).toHaveLength(33)
    expect(path[0][0]).toBeCloseTo(WAW[0], 5)
    expect(path[32][1]).toBeCloseTo(JFK[1], 5)
  })

  it('bends north on a transatlantic route', () => {
    const path = greatCircle(WAW, JFK, 32)
    const highest = Math.max(...path.map(([lat]) => lat))
    expect(highest).toBeGreaterThan(WAW[0] + 5)
  })

  it('measures distance in km', () => {
    expect(distanceKm(WAW, JFK)).toBeGreaterThan(6800)
    expect(distanceKm(WAW, JFK)).toBeLessThan(6900)
    expect(greatCircle(WAW, WAW)).toEqual([WAW, WAW])
  })

  it('gives a compass bearing', () => {
    expect(bearing([0, 0], [10, 0])).toBeCloseTo(0)
    expect(bearing([0, 0], [0, 10])).toBeCloseTo(90)
  })
})
