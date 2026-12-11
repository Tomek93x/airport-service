import type { FlightDetail, FlightListItem, Me, Order, Stats } from '@/api/types'

const HOUR = 3_600_000
export const inHours = (hours: number) => new Date(Date.now() + hours * HOUR).toISOString()

export const WAW = { id: 1, code: 'WAW', name: 'Warsaw Chopin Airport', closest_big_city: 'Warsaw' }
export const LHR = {
  id: 5,
  code: 'LHR',
  name: 'London Heathrow Airport',
  closest_big_city: 'London',
}

export const guest: Me = {
  username: 'guest-abc',
  is_guest: true,
  is_read_only: false,
  is_staff: false,
  expires_at: inHours(24),
  max_seats_per_order: 6,
}

export function flightListItem(overrides: Partial<FlightListItem> = {}): FlightListItem {
  return {
    id: 42,
    route: 'Warsaw Chopin Airport -> London Heathrow Airport',
    origin: WAW,
    destination: LHR,
    airplane: 'Boeing 737 SP-LWA',
    airplane_capacity: 186,
    departure_time: inHours(48),
    arrival_time: inHours(50.5),
    tickets_available: 120,
    ...overrides,
  }
}

export function flightDetail(overrides: Partial<FlightDetail> = {}): FlightDetail {
  return {
    id: 42,
    route: {
      id: 3,
      source: 'Warsaw Chopin Airport',
      destination: 'London Heathrow Airport',
      distance: 1450,
    },
    origin: { ...WAW, latitude: 52.1657, longitude: 20.9671 },
    destination: { ...LHR, latitude: 51.47, longitude: -0.4543 },
    airplane: {
      id: 7,
      name: 'Embraer 195 SP-LNA',
      rows: 4,
      seats_in_row: 4,
      airplane_type: 'Embraer E195',
      capacity: 16,
      image: null,
    },
    departure_time: inHours(48),
    arrival_time: inHours(50.5),
    crew: [{ id: 1, first_name: 'Anna', last_name: 'Nowak', full_name: 'Anna Nowak' }],
    taken_places: [
      { id: 1, row: 1, seat: 1, flight: 42 },
      { id: 2, row: 2, seat: 3, flight: 42 },
    ],
    ...overrides,
  }
}

export function order(overrides: Partial<Order> = {}): Order {
  return {
    id: 9,
    created_at: inHours(-2),
    tickets: [
      { id: 101, row: 3, seat: 2, passenger_name: 'Anna Nowak', flight: flightListItem() },
      { id: 102, row: 3, seat: 3, passenger_name: 'Jan Nowak', flight: flightListItem() },
    ],
    ...overrides,
  }
}

export const stats: Stats = {
  totals: {
    airports: 2,
    routes: 1,
    upcoming_flights: 3,
    tickets_sold: 1234,
    average_occupancy: 0.42,
  },
  airports: [
    {
      id: 1,
      code: 'WAW',
      name: WAW.name,
      city: 'Warsaw',
      latitude: 52.1,
      longitude: 20.9,
      upcoming_departures: 3,
    },
    {
      id: 5,
      code: 'LHR',
      name: LHR.name,
      city: 'London',
      latitude: 51.4,
      longitude: -0.4,
      upcoming_departures: 0,
    },
  ],
  occupancy_by_route: [
    { route_id: 3, source: 'WAW', destination: 'LHR', flights: 3, occupancy: 0.42 },
  ],
  popular_routes: [
    {
      route_id: 3,
      source: 'WAW',
      destination: 'LHR',
      source_city: 'Warsaw',
      destination_city: 'London',
      tickets: 1234,
    },
  ],
  bookings_by_day: [{ day: '2026-12-01', orders: 3, tickets: 10 }],
}
