import { expect, type APIRequestContext, type Page } from '@playwright/test'

/** Pick an airport in one of the search form selects (Radix Select). */
export async function chooseAirport(page: Page, label: 'Skąd' | 'Dokąd', city: string) {
  await page.getByLabel(label).click()
  await page.getByRole('option', { name: new RegExp(city) }).click()
}

/** Open the first search result and wait for its seat map. */
export async function openFirstFlight(page: Page) {
  await page
    .getByRole('link', { name: /Warsaw – London/ })
    .first()
    .click()
  await expect(page.getByRole('grid', { name: 'Mapa miejsc' })).toBeVisible()
  return Number(page.url().split('/').pop())
}

/** A second guest books a seat behind the user's back. */
export async function bookAsSomeoneElse(
  request: APIRequestContext,
  flight: number,
  row: number,
  seat: number,
) {
  const guest = await request.post('/api/auth/guest/')
  expect(guest.status()).toBe(201)
  const { access } = (await guest.json()) as { access: string }
  const order = await request.post('/api/airport/orders/', {
    headers: { Authorization: `Bearer ${access}` },
    data: { tickets: [{ flight, row, seat, passenger_name: 'Someone Faster' }] },
  })
  expect(order.status()).toBe(201)
}

/** First free seat in the map, as "row-seat" numbers. */
export async function freeSeats(page: Page, count: number) {
  const cells = page.locator('[role="gridcell"]:not([aria-disabled="true"])')
  const seats: { row: number; seat: number; code: string }[] = []
  for (let i = 0; i < count; i++) {
    const code = (await cells.nth(i).getAttribute('data-seat'))!
    const row = Number(code.slice(0, -1))
    const seat = 'ABCDEFGHJKLMNOPQRSTUVWXYZ'.indexOf(code.slice(-1)) + 1
    seats.push({ row, seat, code })
  }
  return seats
}
