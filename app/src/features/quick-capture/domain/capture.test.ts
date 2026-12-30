import { describe, expect, it } from 'vitest'
import { captureNote } from './capture'

describe('captureNote', () => {
  it('takes the first line as title and the rest as body, tagged, in the inbox', () => {
    const note = captureNote('Rappeler Léa\nau sujet du devis\n', [])
    expect(note).toMatchObject({
      id: 'inbox/rappeler-lea.md',
      type: 'note',
      title: 'Rappeler Léa',
      content: 'au sujet du devis\n',
      tags: ['capture'],
    })
  })

  it('keeps nothing from an empty capture', () => {
    expect(captureNote('  \n ', [])).toBeNull()
  })

  it('does not take a file already there', () => {
    expect(captureNote('Idée', ['inbox/idee.md'])?.id).toBe('inbox/idee-2.md')
  })
})
