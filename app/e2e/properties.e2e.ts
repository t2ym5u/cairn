/**
 * What a note lacks shows on the note itself, where it is fixed: an open
 * action without a topic or a due date flags both, and the empty secondary
 * fields wait behind a button instead of burying them.
 */
import { expect, test } from '@playwright/test'
import { openApp } from './fixtures'

test('an action shows what it lacks, and stops once it is filled', async ({ page }) => {
  await openApp(page)
  await page.getByRole('button', { name: '+ Nouvelle' }).click()
  await page.getByRole('button', { name: 'Action', exact: true }).click()
  await page.getByPlaceholder('Titre…').fill('Relancer le fournisseur')
  await page.getByRole('button', { name: 'Créer' }).click()
  await page.getByRole('button', { name: 'Aperçu', exact: true }).click()

  const toFill = page.getByTitle('À renseigner')
  await expect(toFill).toHaveCount(2)

  await toFill.locator('input[type="date"]').fill('2027-01-15')
  await expect(page.getByTitle('À renseigner')).toHaveCount(1)
})

test('folds the empty secondary fields behind a button', async ({ page }) => {
  await openApp(page)
  await page.getByRole('button', { name: '+ Nouvelle' }).click()
  await page.getByRole('button', { name: 'Action', exact: true }).click()
  await page.getByPlaceholder('Titre…').fill('Action sans tags')
  await page.getByRole('button', { name: 'Créer' }).click()
  await page.getByRole('button', { name: 'Aperçu', exact: true }).click()

  const properties = page.locator('dl')
  await expect(properties.getByText('Tags', { exact: true })).toBeHidden()
  await properties.getByRole('button', { name: /champs vides/ }).click()
  await expect(properties.getByText('Tags', { exact: true })).toBeVisible()
})
