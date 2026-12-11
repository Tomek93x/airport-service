import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

import { chooseAirport, openFirstFlight } from './helpers'

test('search from the home page with filters and sorting @mobile', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Dokąd lecimy?' })).toBeVisible()
  await chooseAirport(page, 'Skąd', 'Warsaw')
  await chooseAirport(page, 'Dokąd', 'London')
  await page.getByRole('button', { name: 'Szukaj lotów' }).click()

  await expect(page).toHaveURL(/\/flights\?from=WAW&to=LHR/)
  const cards = page.getByRole('link', { name: /Warsaw – London/ })
  await expect(cards.first()).toBeVisible()
  expect(await cards.count()).toBeGreaterThan(1)
  await expect(page.getByText(/\d+ lot(y|ów)?$/).first()).toBeVisible()

  // sorting by free seats puts the emptiest flight first
  const sorted = page.waitForResponse((response) =>
    response.url().includes('ordering=-tickets_available'),
  )
  await page.getByRole('combobox', { name: 'Sortuj' }).click()
  await page.getByRole('option', { name: 'Najwięcej wolnych miejsc' }).click()
  await expect(page).toHaveURL(/sort=-tickets_available/)
  await sorted
  await expect(page.locator('ul.opacity-60')).toHaveCount(0)
  const seats = await page.locator('[data-slot="badge"]').allTextContents()
  const numbers = seats.map((text) => Number(text.match(/\d+/)![0]))
  expect(numbers).toEqual([...numbers].sort((a, b) => b - a))
})

test('departure hour filter narrows the list', async ({ page }) => {
  await page.goto('/flights?from=WAW')
  const cards = page.getByRole('link', { name: /^Warsaw –/ })
  await expect(cards.first()).toBeVisible()
  const filtered = page.waitForResponse((response) => response.url().includes('departure_after='))
  await page.getByLabel('Od', { exact: true }).fill('12:00')
  await expect(page).toHaveURL(/after=12%3A00/)
  await filtered
  await expect(page.locator('ul.opacity-60')).toHaveCount(0)
  await expect(cards.first()).toBeVisible()
  const departures = await cards.evaluateAll((links) =>
    links.map((link) => link.querySelector('p.font-display')?.textContent ?? ''),
  )
  for (const time of departures) expect(time >= '12:00').toBe(true)
})

test('pages have no detectable a11y violations in both themes', async ({ page }) => {
  const check = async (label: string) => {
    await page.waitForLoadState('networkidle')
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
    return results.violations.flatMap((violation) =>
      violation.nodes.map(
        (node) =>
          `${label}: ${violation.id} ${node.target.join(' ')} ${node.any[0]?.message ?? ''}`,
      ),
    )
  }
  const found: string[] = []
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme })
    for (const path of ['/', '/flights?from=WAW&to=LHR', '/stats', '/trips', '/login']) {
      await page.goto(path)
      found.push(...(await check(`${scheme} ${path}`)))
    }
    await page.goto('/flights?from=WAW&to=LHR')
    await openFirstFlight(page)
    found.push(...(await check(`${scheme} flight`)))
  }
  expect(found).toEqual([])
})

test('unknown pages show the 404 screen', async ({ page }) => {
  await page.goto('/no-such-page')
  await expect(page.getByRole('heading', { name: 'Ten lot nie istnieje' })).toBeVisible()
  await expect(page.getByText('404')).toBeVisible()
})
