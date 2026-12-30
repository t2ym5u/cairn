import { expect, type Page } from '@playwright/test'

/**
 * Opens the application on its example vault, past the « What's new » window
 * that greets every new browser profile.
 */
export async function openApp(page: Page) {
  await page.goto('/')
  const whatsNew = page.getByRole('dialog')
  await expect(whatsNew).toBeVisible()
  await whatsNew.press('Escape')
  await expect(whatsNew).toBeHidden()
}

/** ⌘ on macOS, Ctrl elsewhere: the application accepts both. */
export const mod = process.platform === 'darwin' ? 'Meta' : 'Control'
