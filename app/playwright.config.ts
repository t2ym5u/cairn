/**
 * Interface tests, in a real browser, against `pnpm dev`: outside Tauri the
 * application falls back on its in-memory adapter seeded with example notes,
 * so nothing is written to disk and no Rust is needed.
 *
 * Files end in `.e2e.ts`, not `.spec.ts`, so that Vitest leaves them alone.
 */
import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  testMatch: '**/*.e2e.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: 'http://localhost:1420',
    // The interface follows the system language; the vault's examples too.
    locale: 'fr-FR',
    viewport: { width: 1280, height: 800 },
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'pnpm dev',
    url: 'http://localhost:1420',
    reuseExistingServer: !process.env.CI,
  },
})
