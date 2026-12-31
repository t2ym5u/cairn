/**
 * What a note's own view offers: switching modes, renaming, deleting after a
 * confirmation. Each gesture works on a note created for the test, so the
 * example vault stays as it was for the others.
 */
import { expect, type Page, test } from '@playwright/test'
import { openApp } from './fixtures'

async function newNote(page: Page, title: string) {
  await openApp(page)
  await page.getByRole('button', { name: '+ Nouvelle' }).click()
  await page.getByPlaceholder('Titre…').fill(title)
  await page.getByRole('button', { name: 'Créer' }).click()
  await expect(page.getByRole('heading', { name: title })).toBeVisible()
}

test('switches between the three modes', async ({ page }) => {
  await newNote(page, 'Note des modes')
  await page.getByRole('button', { name: 'Source', exact: true }).click()
  await expect(page.locator('.cm-editor')).toBeVisible()
  await page.getByRole('button', { name: 'Aperçu', exact: true }).click()
  await expect(page.locator('.cm-editor')).toBeHidden()
})

test('renames a note from its menu', async ({ page }) => {
  await newNote(page, 'Note à renommer')
  await page.getByTitle('Actions sur la note').click()
  await page.getByRole('button', { name: 'Renommer ou déplacer…' }).click()
  await page.getByLabel('Titre', { exact: true }).fill('Note renommée')
  await page.getByRole('button', { name: 'Appliquer' }).click()
  await expect(page.getByRole('heading', { name: 'Note renommée' })).toBeVisible()
})

test('deletes a note only once confirmed', async ({ page }) => {
  await newNote(page, 'Note à supprimer')
  const heading = page.getByRole('heading', { name: 'Note à supprimer' })

  await page.getByTitle('Actions sur la note').click()
  await page.getByRole('button', { name: 'Supprimer…' }).click()
  await page.getByRole('button', { name: 'Annuler' }).click()
  await expect(heading).toBeVisible()

  await page.getByTitle('Actions sur la note').click()
  await page.getByRole('button', { name: 'Supprimer…' }).click()
  await page.getByRole('button', { name: 'Supprimer', exact: true }).click()
  await expect(heading).toBeHidden()
})
