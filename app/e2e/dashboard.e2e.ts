/**
 * The weekly check-in: a colour per active project, with its reasons, and the
 * open actions grouped by who asked for them.
 */
import { expect, test } from '@playwright/test'
import { openApp } from './fixtures'

test('gives each active project a colour, with its reasons', async ({ page }) => {
  await openApp(page)
  const dots = page.getByRole('img', {
    name: /^(Sur les rails|À surveiller|En difficulté)/,
  })
  await expect(dots.first()).toBeVisible()
})

test('groups open actions by who asked for them', async ({ page }) => {
  await openApp(page)
  await page.getByRole('button', { name: '+ Nouvelle' }).click()
  await page.getByRole('button', { name: 'Action', exact: true }).click()
  await page.getByPlaceholder('Titre…').fill('Préparer le comité')
  await page.getByRole('button', { name: 'Créer' }).click()
  await page.getByRole('button', { name: 'Aperçu', exact: true }).click()

  await page.getByRole('button', { name: /champs vides/ }).click()
  const field = page
    .locator('dt', { hasText: 'Demandé par' })
    .locator('xpath=following-sibling::dd[1]//input')
  await field.fill('Direction')
  await field.press('Tab')

  await page.getByRole('button', { name: 'Tableau de bord' }).first().click()
  const section = page.locator('section', { hasText: 'Demandé par' })
  await expect(section.getByText('Direction')).toBeVisible()
  await expect(section.getByRole('button', { name: 'Préparer le comité' })).toBeVisible()
})
