/**
 * The root component provides the translator to the whole interface. It used
 * to read it back with `useT()`, which gave it the French fallback: its own
 * top bar stayed in French in the English interface (2026-12-30).
 */
import { expect, test } from '@playwright/test'
import { openApp } from './fixtures'

test.use({ locale: 'en-US' })

test('the top bar follows the interface language', async ({ page }) => {
  await openApp(page)
  await expect(page.getByTitle('Back (⌘[)')).toBeVisible()
  await expect(page.getByTitle('Go to (⌘K)')).toBeVisible()
})
