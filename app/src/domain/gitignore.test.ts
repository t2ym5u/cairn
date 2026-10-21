import { describe, expect, it } from 'vitest'
import { completer, REGLES } from './gitignore'

describe('completer', () => {
  it('crée les règles dans un fichier vide', () => {
    const r = completer('')!
    for (const regle of REGLES) expect(r).toContain(regle)
  })

  it('rend null quand tout est déjà présent', () => {
    // Pas d'écriture inutile : elle produirait un commit parasite.
    expect(completer(REGLES.join('\n'))).toBeNull()
  })

  it('n\'ajoute que ce qui manque', () => {
    const r = completer('_audio/\n')!
    expect(r).toContain('.DS_Store')
    expect(r.match(/_audio\//g)).toHaveLength(1)
  })

  it('préserve le contenu existant', () => {
    const r = completer('node_modules\n*.log\n')!
    expect(r).toContain('node_modules')
    expect(r).toContain('*.log')
  })

  it('ignore les espaces autour d\'une règle existante', () => {
    expect(completer('  _audio/  \n.DS_Store')).toBeNull()
  })
})
