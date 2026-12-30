import { homedir } from 'node:os'
import { describe, expect, it } from 'vitest'
import { firstRefused, parseAllowList, parseCommands, splitWords } from '../src/commands'

describe('splitWords', () => {
  it('separates on spaces and groups quotes', () => {
    expect(splitWords('open "Compte rendu.pdf"')).toEqual(['open', 'Compte rendu.pdf'])
    expect(splitWords("code 'mon projet'")).toEqual(['code', 'mon projet'])
    expect(splitWords('open Compte\\ rendu.pdf')).toEqual(['open', 'Compte rendu.pdf'])
  })

  it('keeps an empty quoted argument', () => {
    expect(splitWords('open ""')).toEqual(['open', ''])
  })

  it('interprets nothing a shell would chain on', () => {
    // No `;`, no `|`, no `$()`: they stay inside the argument they touch.
    expect(splitWords('open a.pdf; rm -rf ~')).toEqual([
      'open',
      'a.pdf;',
      'rm',
      '-rf',
      '~',
    ])
    expect(splitWords('open $(whoami)')).toEqual(['open', '$(whoami)'])
  })

  it('refuses an unclosed quote', () => {
    expect(() => splitWords('open "a.pdf')).toThrow()
  })
})

describe('parseCommands', () => {
  it('skips blank lines and comments, expands ~', () => {
    expect(
      parseCommands('# le devis\nopen pieces/devis.pdf\n\ncode ~/Projets/cairn'),
    ).toEqual([
      { program: 'open', args: ['pieces/devis.pdf'] },
      { program: 'code', args: [`${homedir()}/Projets/cairn`] },
    ])
  })
})

describe('firstRefused', () => {
  const allowed = ['open', 'code']
  it('lets allowed programs through', () => {
    expect(firstRefused(parseCommands('open a\ncode b'), allowed)).toBeNull()
  })
  it('names the first program off the list', () => {
    expect(firstRefused(parseCommands('open a\nrm -rf b\ncurl c'), allowed)).toBe('rm')
  })
  it('does not take a path for the program name', () => {
    expect(firstRefused(parseCommands('/usr/bin/open a'), allowed)).toBe('/usr/bin/open')
  })
})

it('parseAllowList trims and drops empties', () => {
  expect(parseAllowList(' open, code ,,cursor ')).toEqual(['open', 'code', 'cursor'])
})
