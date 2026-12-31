/**
 * The weekly review asks what a meeting produced, and a project what will
 * close it.
 */
import { expect, test } from '@playwright/test'
import { openApp } from './fixtures'

test('lists a meeting with no follow-up, and settles it in place', async ({ page }) => {
  await openApp(page)
  await page.getByRole('button', { name: '+ Nouvelle' }).click()
  await page.getByRole('button', { name: 'Réunion', exact: true }).click()
  await page.getByPlaceholder('Titre…').fill('Point hebdo sans suite')
  await page.getByRole('button', { name: 'Créer' }).click()
  await expect(
    page.getByRole('heading', { name: 'Point hebdo sans suite' }),
  ).toBeVisible()

  await page.getByRole('button', { name: 'Revue' }).first().click()
  // Step by step until the meetings' one.
  const heading = page.getByRole('heading', { name: 'Réunions sans suite' })
  for (let i = 0; i < 8 && !(await heading.isVisible()); i++)
    await page.getByRole('button', { name: 'Suivant' }).click()
  await expect(heading).toBeVisible()
  const item = page.locator('li', { hasText: 'Point hebdo sans suite' })
  await item.getByRole('button', { name: 'rien à en tirer' }).click()
  await expect(page.locator('li', { hasText: 'Point hebdo sans suite' })).toHaveCount(0)
})

test('asks an active project what will close it', async ({ page }) => {
  await openApp(page)
  await page.getByRole('button', { name: 'Migration depuis Obsidian' }).first().click()
  const criterion = page.locator('dt', { hasText: 'Critère de fin' })
  await expect(criterion).toBeVisible()
  await expect(criterion.locator('xpath=following-sibling::dd[1]')).toHaveAttribute(
    'title',
    'À renseigner',
  )
})
