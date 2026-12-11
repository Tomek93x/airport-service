import 'leaflet/dist/leaflet.css'

import L from 'leaflet'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { CircleMarker, MapContainer, Marker, Polyline, TileLayer, Tooltip } from 'react-leaflet'

import type { Airport } from '@/api/types'
import { bearing, greatCircle, type LatLng } from '@/lib/geo'

// OpenStreetMap tiles: free with attribution, no API key. The dark theme inverts them in
// CSS (.route-map in index.css) instead of loading a second tile set.
const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'

function planeIcon(rotation: number) {
  return L.divIcon({
    className: '',
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    html: `<div style="transform: rotate(${rotation}deg)" class="grid size-[30px] place-items-center rounded-full bg-primary text-primary-foreground shadow-lg ring-4 ring-primary/25"><svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z"/></svg></div>`,
  })
}

export default function RouteMap({
  origin,
  destination,
}: {
  origin: Airport
  destination: Airport
}) {
  const { t } = useTranslation()
  const from: LatLng = [origin.latitude ?? 0, origin.longitude ?? 0]
  const to: LatLng = [destination.latitude ?? 0, destination.longitude ?? 0]
  const path = useMemo(() => greatCircle(from, to, 96), [from[0], from[1], to[0], to[1]]) // eslint-disable-line react-hooks/exhaustive-deps
  const middle = path[Math.floor(path.length / 2)]
  const heading = bearing(middle, path[Math.floor(path.length / 2) + 1] ?? to)
  const bounds = L.latLngBounds(path).pad(0.25)
  const label = t('flight.mapLabel', {
    from: origin.closest_big_city,
    to: destination.closest_big_city,
  })

  return (
    <figure
      className="route-map relative isolate overflow-hidden rounded-2xl border"
      aria-label={label}
    >
      <MapContainer
        bounds={bounds}
        boundsOptions={{ maxZoom: 6 }}
        scrollWheelZoom={false}
        className="h-64 w-full sm:h-80"
        attributionControl
        keyboard
      >
        {/* detectRetina: zoom+1 tiles at half size on dense screens, so the 256 px tiles are
            not upscaled (Lighthouse image-size-responsive; also sharper on phones). */}
        <TileLayer url={TILES} attribution={ATTRIBUTION} maxZoom={10} detectRetina />
        <Polyline
          positions={path}
          pathOptions={{ color: 'var(--primary)', weight: 3, dashArray: '8 8', opacity: 0.9 }}
        />
        {[
          { position: from, airport: origin },
          { position: to, airport: destination },
        ].map(({ position, airport }) => (
          <CircleMarker
            key={airport.id}
            center={position}
            radius={7}
            pathOptions={{
              color: 'var(--primary)',
              fillColor: 'var(--background)',
              fillOpacity: 1,
              weight: 3,
            }}
          >
            <Tooltip permanent direction="top" offset={[0, -8]} className="font-semibold">
              {airport.code || airport.closest_big_city}
            </Tooltip>
          </CircleMarker>
        ))}
        <Marker position={middle} icon={planeIcon(heading)} interactive={false} keyboard={false} />
      </MapContainer>
      <figcaption className="sr-only">{label}</figcaption>
    </figure>
  )
}
