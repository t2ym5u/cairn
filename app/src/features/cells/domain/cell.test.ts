import { describe, expect, it } from 'vitest'
import { splitRender } from '../../../domain/render'
import { claimsCell, parseCell } from './cell'

const cells = { id: 'cells', claims: claimsCell, parse: parseCell }
const fence = (info: string, corps: string) => `\`\`\`${info}\n${corps}\n\`\`\``

describe('a cell', () => {
  it('is claimed by `run`, not by any code fence', () => {
    expect(claimsCell('ts run')).toBe(true)
    expect(claimsCell('JavaScript run')).toBe(true)
    expect(claimsCell('ts')).toBe(false)
  })

  it('recognises js as javascript', () => {
    expect(parseCell('js run', 'x', 0).lang).toBe('javascript')
    expect(parseCell('ts run', 'x', 0).lang).toBe('typescript')
  })

  it('parses the queries declared at its head', () => {
    const corps =
      '/* hub\nouvertes: {types: [action], statuts: [a-faire]}\n*/\nconsole.log(1)'
    expect(parseCell('ts run', corps, 0).queries).toMatchObject({
      ouvertes: { types: ['action'], statuts: ['a-faire'] },
    })
  })

  it('knows where it ends, to write its output below', () => {
    const content = `Avant\n\n${fence('ts run', 'x')}`
    const [, s] = splitRender(content, undefined, [cells])
    expect(s.genre === 'fence' && (s.data as { end: number }).end).toBe(content.length)
  })

  it('flags an invalid query without breaking the render', () => {
    const corps = '/* hub\nmauvaise: {types: [tache]}\n*/\nx'
    const [s] = splitRender(fence('ts run', corps), undefined, [cells])
    expect(s.genre).toBe('erreur')
  })
})
