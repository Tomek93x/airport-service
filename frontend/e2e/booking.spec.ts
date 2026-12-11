import { expect, test } from '@playwright/test'

import { bookAsSomeoneElse, freeSeats, openFirstFlight } from './helpers'

test('book two seats, get boarding passes, cancel @mobile', async ({ page }) => {
  await page.goto('/flights?from=WAW&to=LHR')
  await openFirstFlight(page)
  const [first, second] = await freeSeats(page, 2)

  // one seat with the mouse, one with the keyboard
  await page.locator(`[data-seat="${first.code}"]`).click()
  await page.locator(`[data-seat="${second.code}"]`).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByText('Wybrano 2 miejsca')).toBeVisible()

  await page.getByRole('button', { name: /Dalej: dane pasażerów/ }).click()
  await page.getByLabel(`Pasażer na miejscu ${first.code}`).fill('Anna Nowak')
  await page.getByLabel(`Pasażer na miejscu ${second.code}`).fill('Jan Kowalski')
  await page.getByRole('button', { name: 'Dalej', exact: true }).click()
  await expect(page.getByText(`Miejsce ${first.code}`)).toBeVisible()
  await page.getByRole('button', { name: 'Potwierdź rezerwację' }).click()

  await expect(page).toHaveURL(/\/trips$/)
  const passes = page.getByRole('article')
  await expect(passes).toHaveCount(2)
  await expect(page.getByRole('img', { name: `Kod QR biletu ${first.code}` })).toBeVisible()
  await expect(passes.filter({ hasText: 'Jan Kowalski' })).toBeVisible()

  await page.getByRole('button', { name: 'Anuluj rezerwację' }).click()
  await page.getByRole('button', { name: 'Tak, anuluj' }).click()
  await expect(page.getByText('Nie masz jeszcze żadnych podróży')).toBeVisible()
})

test('a seat taken meanwhile refreshes the map', async ({ page, request }) => {
  await page.goto('/flights?from=WAW&to=LHR')
  const flight = await openFirstFlight(page)
  const [seat] = await freeSeats(page, 1)
  await page.locator(`[data-seat="${seat.code}"]`).click()
  await page.getByRole('button', { name: /Dalej: dane pasażerów/ }).click()
  await page.getByLabel(`Pasażer na miejscu ${seat.code}`).fill('Anna Nowak')
  await page.getByRole('button', { name: 'Dalej', exact: true }).click()

  await bookAsSomeoneElse(request, flight, seat.row, seat.seat)
  await page.getByRole('button', { name: 'Potwierdź rezerwację' }).click()

  await expect(page.getByText('Ktoś był szybszy')).toBeVisible()
  await expect(page.getByText(`Miejsce ${seat.code} zostało właśnie zajęte`)).toBeVisible()
  await expect(page.locator(`[data-seat="${seat.code}"]`)).toHaveAttribute('aria-disabled', 'true')
  await expect(page.getByText('Nie wybrano jeszcze miejsc.')).toBeVisible()
})
