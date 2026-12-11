import type { components } from './schema'

type Schemas = components['schemas']

export type Airport = Schemas['Airport']
export type AirportBrief = Schemas['AirportBrief']
export type FlightListItem = Schemas['FlightList']
export type FlightDetail = Schemas['FlightDetail']
export type Me = Schemas['Me']
export type GuestToken = Schemas['GuestToken']
export type Order = Schemas['OrderList']
export type OrderTicket = Schemas['TicketList']
export type Stats = Schemas['Stats']
export type PaginatedFlights = Schemas['PaginatedFlightListList']
export type PaginatedOrders = Schemas['PaginatedOrderListList']

/** A seat as the booking flow keeps it: 1-based row and seat number. */
export interface Seat {
  row: number
  seat: number
}

/** 400 body of POST /orders/ when a seat was taken in the meantime. */
export interface SeatTakenError {
  code: ['seat_taken']
  tickets: string[]
  taken_seats: { flight: string | number; row: string | number; seat: string | number }[]
}
