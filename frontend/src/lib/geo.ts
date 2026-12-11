export type LatLng = [number, number]

const rad = (deg: number) => (deg * Math.PI) / 180
const deg = (radians: number) => (radians * 180) / Math.PI

/**
 * Points along the great circle between two coordinates (the route a plane flies), so a
 * Warsaw - New York line curves north on the map like on airline maps.
 */
export function greatCircle(from: LatLng, to: LatLng, points = 64): LatLng[] {
  const [lat1, lon1] = [rad(from[0]), rad(from[1])]
  const [lat2, lon2] = [rad(to[0]), rad(to[1])]
  const d =
    2 *
    Math.asin(
      Math.sqrt(
        Math.sin((lat2 - lat1) / 2) ** 2 +
          Math.cos(lat1) * Math.cos(lat2) * Math.sin((lon2 - lon1) / 2) ** 2,
      ),
    )
  if (d === 0) return [from, to]
  const result: LatLng[] = []
  for (let i = 0; i <= points; i++) {
    const f = i / points
    const a = Math.sin((1 - f) * d) / Math.sin(d)
    const b = Math.sin(f * d) / Math.sin(d)
    const x = a * Math.cos(lat1) * Math.cos(lon1) + b * Math.cos(lat2) * Math.cos(lon2)
    const y = a * Math.cos(lat1) * Math.sin(lon1) + b * Math.cos(lat2) * Math.sin(lon2)
    const z = a * Math.sin(lat1) + b * Math.sin(lat2)
    result.push([deg(Math.atan2(z, Math.sqrt(x * x + y * y))), deg(Math.atan2(y, x))])
  }
  return result
}

/** Great-circle distance in kilometres. */
export function distanceKm(from: LatLng, to: LatLng) {
  const [lat1, lon1, lat2, lon2] = [rad(from[0]), rad(from[1]), rad(to[0]), rad(to[1])]
  const h =
    Math.sin((lat2 - lat1) / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin((lon2 - lon1) / 2) ** 2
  return 2 * 6371 * Math.asin(Math.sqrt(h))
}

/** Initial compass bearing (degrees from north) from one point to the next. */
export function bearing(from: LatLng, to: LatLng) {
  const [lat1, lat2] = [rad(from[0]), rad(to[0])]
  const dLon = rad(to[1] - from[1])
  const y = Math.sin(dLon) * Math.cos(lat2)
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon)
  return (deg(Math.atan2(y, x)) + 360) % 360
}
