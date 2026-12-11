import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

import { expect, test } from '@playwright/test'

const html = { Accept: 'text/html' }

test('the home page arrives prerendered in the visitor language', async ({ request }) => {
  const pl = await (
    await request.get('/', { headers: { ...html, 'Accept-Language': 'pl-PL,pl;q=0.9' } })
  ).text()
  expect(pl).toContain('<html lang="pl">')
  expect(pl).toContain('data-prerendered="pl"')
  expect(pl).toMatch(/<h1[^>]*>Dokąd lecimy\?<\/h1>/)
  // the only inline script is the theme script, allowed by its hash in the CSP
  const csp = readFileSync('nginx/security-headers.conf', 'utf8')
  const inline = [...pl.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1]!)
  expect(inline).toHaveLength(1)
  const hash = createHash('sha256').update(inline[0]!).digest('base64')
  expect(csp).toContain(`'sha256-${hash}'`)

  const en = await (
    await request.get('/', { headers: { ...html, 'Accept-Language': 'en-US,en;q=0.9' } })
  ).text()
  expect(en).toContain('<html lang="en">')
  expect(en).toMatch(/<h1[^>]*>Where to next\?<\/h1>/)

  const shell = await (await request.get('/flights?from=WAW', { headers: html })).text()
  expect(shell).not.toContain('data-prerendered')
})

test('the prerendered page hydrates without errors and remembers the language @mobile', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })

  await page.goto('/')
  await expect(page.locator('#root')).toHaveAttribute('data-prerendered', 'pl')
  // interactive after hydration: the language toggle switches the page
  await page.getByRole('button', { name: 'Język: English' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Where to next?')

  // the choice is kept in a cookie, so the next visit gets the English HTML straight away
  await page.reload()
  await expect(page.locator('#root')).toHaveAttribute('data-prerendered', 'en')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Where to next?')

  // menus opened after hydration point at existing elements (ids match the server's)
  await page.getByRole('button', { name: 'Change theme' }).click()
  const controls = await page.locator('[aria-expanded="true"]').getAttribute('aria-controls')
  await expect(page.getByRole('menu')).toHaveAttribute('id', controls ?? 'missing')

  expect(errors).toEqual([])
})
