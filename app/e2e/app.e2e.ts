/**
 * The paths a change to the application's root is most likely to break:
 * getting about, the palette, creating a note, a gesture across the vault and
 * its undo. None of them is reachable from the unit tests, which mount no
 * component.
 */
import { expect, test } from '@playwright/test'
import { mod, openApp } from './fixtures'

test('opens on the dashboard of the example vault', async ({ page }) => {
  await openApp(page)
  await expect(page.getByRole('heading', { name: 'Tableau de bord' })).toBeVisible()
})

test('goes to a view from the palette, and back', async ({ page }) => {
  await openApp(page)
  await page.keyboard.press(`${mod}+Shift+KeyP`)
  await page.keyboard.type('agenda')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Agenda' })).toBeVisible()

  await page.getByTitle('Précédent (⌘[)').click()
  await expect(page.getByRole('heading', { name: 'Tableau de bord' })).toBeVisible()

  await page.getByTitle('Suivant (⌘])').click()
  await expect(page.getByRole('heading', { name: 'Agenda' })).toBeVisible()
})

test('opens a note in a tab, and closes it', async ({ page }) => {
  await openApp(page)
  await page.getByRole('button', { name: 'Migration depuis Obsidian' }).first().click()
  const heading = page.getByRole('heading', { name: 'Migration depuis Obsidian' })
  await expect(heading).toBeVisible()

  // Closing the only tab goes back to the view behind it.
  await page.getByTitle('Fermer', { exact: true }).click()
  await expect(heading).toBeHidden()
  await expect(page.getByRole('heading', { name: 'Tableau de bord' })).toBeVisible()
})

test('creates a note and opens it where one can type', async ({ page }) => {
  await openApp(page)
  await page.getByRole('button', { name: '+ Nouvelle' }).click()
  await page.getByPlaceholder('Titre…').fill('Note de recette')
  await page.getByRole('button', { name: 'Créer' }).click()
  await expect(page.getByRole('heading', { name: 'Note de recette' })).toBeVisible()
})

test('renames a tag across the vault, then undoes it from the palette', async ({
  page,
}) => {
  await openApp(page)
  await page.getByRole('button', { name: 'Entretien' }).first().click()
  const tags = page.locator('section', { hasText: 'Tags' })
  await tags.getByText('perso', { exact: true }).click()
  const field = tags.getByRole('textbox')
  await field.fill('personnel')
  await tags.getByRole('button', { name: 'Renommer' }).click()
  await expect(tags.getByText('personnel', { exact: true })).toBeVisible()

  await page.keyboard.press(`${mod}+Shift+KeyP`)
  await page.keyboard.type('annuler')
  await page.keyboard.press('Enter')
  await expect(tags.getByText('perso', { exact: true })).toBeVisible()
})
