import { useCallback, useEffect, useState } from 'react'

import type { Seat } from '@/api/types'
import { parseSeatKey, seatKey } from '@/lib/seats'

const storageKey = (flightId: number) => `airport.seats.${flightId}`

function load(flightId: number): string[] {
  try {
    const value = JSON.parse(sessionStorage.getItem(storageKey(flightId)) ?? '[]') as unknown
    return Array.isArray(value)
      ? value.filter((key): key is string => typeof key === 'string' && parseSeatKey(key) !== null)
      : []
  } catch {
    return []
  }
}

/**
 * Seats picked for one flight. Kept in sessionStorage, so the selection survives the step
 * from the flight page to the booking wizard and a reload, but not a new tab.
 */
export function useSeatSelection(flightId: number, max: number) {
  const [selected, setSelected] = useState<string[]>(() => load(flightId))

  useEffect(() => {
    sessionStorage.setItem(storageKey(flightId), JSON.stringify(selected))
  }, [flightId, selected])

  /** Returns false when the limit stops the pick. */
  const toggle = useCallback(
    (seat: Seat) => {
      const key = seatKey(seat)
      if (selected.includes(key)) {
        setSelected(selected.filter((item) => item !== key))
        return true
      }
      if (selected.length >= max) return false
      setSelected([...selected, key])
      return true
    },
    [selected, max],
  )

  const remove = useCallback((keys: Iterable<string>) => {
    const drop = new Set(keys)
    setSelected((current) => current.filter((key) => !drop.has(key)))
  }, [])

  const clear = useCallback(() => setSelected([]), [])

  return { selected, toggle, remove, clear }
}
