import { describe, expect, it } from 'vitest'
import { offsetAfterLine } from '../src/cells'
import { insertOutput } from '../src/core'
import { replaceSection, sectionText } from '../src/meeting/transcribe'

describe('replaceSection', () => {
  it('appends a missing section', () => {
    expect(replaceSection('Ordre du jour.\n', 'Transcription', 'Bonjour.')).toBe(
      'Ordre du jour.\n\n## Transcription\n\nBonjour.\n',
    )
  })

  it('replaces only its own section, keeping the next one', () => {
    const body = '## Transcription\n\nancienne\n\n## Compte rendu\n\nà garder\n'
    expect(replaceSection(body, 'Transcription', 'nouvelle')).toBe(
      '## Transcription\n\nnouvelle\n## Compte rendu\n\nà garder\n',
    )
  })

  it('replaces a last section up to the end of the note', () => {
    const body = 'Intro\n\n## Compte rendu\n\nvieux\nplus vieux\n'
    expect(replaceSection(body, 'Compte rendu', 'neuf')).toBe(
      'Intro\n\n## Compte rendu\n\nneuf\n',
    )
  })
})

describe('sectionText', () => {
  it('reads a section up to the next heading', () => {
    const body = '## Transcription\n\n[00:00] Bonjour.\n\n## Compte rendu\n\nx'
    expect(sectionText(body, 'Transcription')).toBe('[00:00] Bonjour.')
  })
  it('is null when absent', () => {
    expect(sectionText('rien', 'Transcription')).toBeNull()
  })
})

describe('cell output', () => {
  const note = 'Avant\n```ts run\nconsole.log(1)\n```\nAprès\n'
  it('finds the end of the closing fence', () => {
    const end = offsetAfterLine(note, 3)
    expect(note.slice(0, end).endsWith('```')).toBe(true)
    expect(note.slice(end)).toBe('\nAprès\n')
  })
  it('writes then replaces a ```sortie block', () => {
    const once = insertOutput(note, offsetAfterLine(note, 3), '1')
    expect(once).toContain('```\n\n```sortie\n1\n```\n')
    const twice = insertOutput(once, offsetAfterLine(once, 3), '2')
    expect(twice).toContain('```sortie\n2\n```')
    expect(twice).not.toContain('```sortie\n1')
  })
})
