import { describe, expect, it } from 'vitest'
import { MAIN_VIEWS, VIEW_KEYS } from './views'
import fr from '../i18n/fr'

describe('the views', () => {
  it('each name a key the catalogue answers', () => {
    // `sidebar.review` was missing, and the sidebar displayed it as itself.
    for (const v of MAIN_VIEWS) expect(fr).toHaveProperty(v.label)
  })

  it('have distinct keys', () => {
    expect(new Set(VIEW_KEYS).size).toBe(VIEW_KEYS.length)
  })

  it('do not list the settings, which are reached from the header', () => {
    expect(VIEW_KEYS).not.toContain('reglages')
  })
})
