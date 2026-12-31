/** An existing vault receives the method on request, without overwriting. */
import { expect, test } from '@playwright/test'
import { mod, openApp } from './fixtures'

test('adds the working method to the vault once, then the command goes away', async ({
  page,
}) => {
  await openApp(page)
  await page.keyboard.press(`${mod}+Shift+KeyP`)
  const command = page.getByText('Ajouter la méthode de travail au coffre')
  await expect(command).toBeVisible()
  await command.click()
  await expect(page.getByText(/ajoutés? au coffre/)).toBeVisible()

  await page.keyboard.press(`${mod}+KeyK`)
  await page.keyboard.type('Méthode de travail')
  await expect(page.getByText('Méthode de travail').first()).toBeVisible()
  await page.keyboard.press('Escape')

  await page.keyboard.press(`${mod}+Shift+KeyP`)
  await expect(page.getByText('Ajouter la méthode de travail au coffre')).toHaveCount(0)
})
