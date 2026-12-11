import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { useAuth } from '@/auth/useAuth'

import { api, unwrap } from './client'
import type { Seat } from './types'

export interface FlightSearch {
  source?: string
  destination?: string
  date?: string
  departure_after?: string
  departure_before?: string
  min_seats?: number
  ordering?:
    'departure_time' | '-departure_time' | 'tickets_available' | '-tickets_available' | 'duration'
  page?: number
}

export const queryKeys = {
  flights: (search: FlightSearch) => ['flights', search] as const,
  flight: (id: number) => ['flight', id] as const,
  orders: ['orders'] as const,
  stats: ['stats'] as const,
}

/** Search results; the previous page stays on screen while filters change. */
export function useFlights(search: FlightSearch, ready = true) {
  const { status } = useAuth()
  return useQuery({
    queryKey: queryKeys.flights(search),
    enabled: status === 'authenticated' && ready,
    placeholderData: keepPreviousData,
    queryFn: async ({ signal }) =>
      unwrap(
        await api.GET('/api/airport/flights/', {
          params: { query: { ...search, upcoming: true } },
          signal,
        }),
      ),
  })
}

export function useFlight(id: number) {
  const { status } = useAuth()
  return useQuery({
    queryKey: queryKeys.flight(id),
    enabled: status === 'authenticated' && Number.isFinite(id),
    queryFn: async ({ signal }) =>
      unwrap(await api.GET('/api/airport/flights/{id}/', { params: { path: { id } }, signal })),
  })
}

export function useOrders() {
  const { status } = useAuth()
  return useQuery({
    queryKey: queryKeys.orders,
    enabled: status === 'authenticated',
    queryFn: async ({ signal }) =>
      unwrap(
        await api.GET('/api/airport/orders/', { params: { query: { page_size: 50 } }, signal }),
      ),
  })
}

export function useStats() {
  return useQuery({
    queryKey: queryKeys.stats,
    staleTime: 60_000,
    queryFn: async ({ signal }) => unwrap(await api.GET('/api/airport/stats/', { signal })),
  })
}

export interface BookingInput {
  flightId: number
  seats: (Seat & { passengerName: string })[]
}

export function useBookSeats() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async ({ flightId, seats }: BookingInput) =>
      unwrap(
        await api.POST('/api/airport/orders/', {
          body: {
            tickets: seats.map(({ row, seat, passengerName }) => ({
              flight: flightId,
              row,
              seat,
              passenger_name: passengerName,
            })),
          },
        }),
      ),
    onSettled: (_data, _error, { flightId }) => {
      void client.invalidateQueries({ queryKey: queryKeys.flight(flightId) })
      void client.invalidateQueries({ queryKey: queryKeys.orders })
      void client.invalidateQueries({ queryKey: ['flights'] })
    },
  })
}

export function useCancelOrder() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      const result = await api.DELETE('/api/airport/orders/{id}/', { params: { path: { id } } })
      if (!result.response.ok) unwrap({ ...result, data: undefined })
    },
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: queryKeys.orders })
      void client.invalidateQueries({ queryKey: ['flight'] })
    },
  })
}
