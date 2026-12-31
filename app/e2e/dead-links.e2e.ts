/**
 * A link written to a note that does not exist shows up in Housekeeping,
 * grouped under its target, with the note that holds it one click away.
 */
import { expect, test } from '@playwright/test'
import { openApp } from './fixtures'

test('lists a dead link in Housekeeping, and leads back to its note', async ({
  page,
}) => {
  await openApp(page)
  await page.getByRole('button', { name: '+ Nouvelle' }).click()
  await page.getByPlaceholder('Titre…').fill('Note au lien mort')
  await page.getByRole('button', { name: 'Créer' }).click()
  await page.getByRole('button', { name: 'Source', exact: true }).click()
  await page.locator('.cm-content').click()
  await page.keyboard.press('ControlOrMeta+End')
  await page.keyboard.type('\nVoir [[note-disparue]].')
  await expect(page.getByText('enregistré', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Entretien' }).first().click()
  const section = page.locator('section', { hasText: 'Liens morts' })
  await expect(section.getByText('[[note-disparue]]')).toBeVisible()

  await section.getByRole('button', { name: 'Note au lien mort' }).click()
  await expect(page.getByRole('heading', { name: 'Note au lien mort' })).toBeVisible()
})
