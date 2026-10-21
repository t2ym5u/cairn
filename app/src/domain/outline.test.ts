import { describe, expect, it } from 'vitest'
import { decouperSections, pliables, sectionsVisibles, titreDe } from './outline'

const NOTE = `Préambule.

## Ordre du jour

- un

### Détail

du détail

## Notes

des notes
`

describe('decouperSections', () => {
  it('rend le préambule puis une section par titre', () => {
    const s = decouperSections(NOTE)
    expect(s.map((x) => x.level)).toEqual([0, 2, 3, 2])
    expect(s.map(titreDe)).toEqual(['', 'Ordre du jour', 'Détail', 'Notes'])
  })

  it('ne crée pas de préambule fantôme quand la note commence par un titre', () => {
    expect(decouperSections('## Un\n\ntexte').map((x) => x.level)).toEqual([2])
  })

  it('garde le contenu sous son titre, titre suivant exclu', () => {
    const [, ordre] = decouperSections(NOTE)
    expect(ordre.corps).toContain('- un')
    expect(ordre.corps).not.toContain('Détail')
  })

  /**
   * Le piège : `# ` dans un bloc de code n'est pas un titre. Sans cela, un
   * commentaire shell ou un titre Markdown cité coupait la note en deux.
   */
  it('ignore les dièses à l’intérieur d’une clôture', () => {
    const note = '## Vrai\n\n```bash\n# pas un titre\n```\n\n## Aussi vrai'
    expect(decouperSections(note).map(titreDe)).toEqual(['Vrai', 'Aussi vrai'])
  })

  it('accepte les clôtures en tilde, et ne les confond pas entre elles', () => {
    const note = '## A\n\n~~~\n# non\n~~~\n\n## B'
    expect(decouperSections(note).map(titreDe)).toEqual(['A', 'B'])
  })

  it('donne un identifiant stable à chaque section', () => {
    const a = decouperSections(NOTE).map((s) => s.id)
    expect(new Set(a).size).toBe(a.length)
    expect(decouperSections(NOTE).map((s) => s.id)).toEqual(a)
  })
})

describe('sectionsVisibles', () => {
  const s = decouperSections(NOTE)

  it('montre tout quand rien n’est plié', () => {
    expect(sectionsVisibles(s, new Set())).toEqual([true, true, true, true])
  })

  it('plier un titre emporte ses sous-titres, pas ses pairs', () => {
    // On plie « Ordre du jour » (niveau 2) : « Détail » (3) disparaît,
    // « Notes » (2) reste.
    const plie = new Set([s[1].id])
    expect(sectionsVisibles(s, plie)).toEqual([true, true, false, true])
  })

  it('plier un sous-titre ne touche à rien d’autre', () => {
    expect(sectionsVisibles(s, new Set([s[2].id]))).toEqual([true, true, true, true])
  })

  it('un titre masqué ne masque pas à son tour ce qui le suit', () => {
    const note = decouperSections('# A\n\n## B\n\n### C\n\n# D')
    // On plie A (1) et B (2) : B et C disparaissent, D revient.
    const vus = sectionsVisibles(note, new Set([note[0].id, note[1].id]))
    expect(vus).toEqual([true, false, false, true])
  })
})

describe('pliables', () => {
  it('écarte le préambule : il n’a pas de titre sur quoi cliquer', () => {
    expect(pliables(decouperSections(NOTE))).toHaveLength(3)
  })
})

describe('le décalage', () => {
  /**
   * Ce que ce test protège : une cellule de code réécrit sa sortie à un offset
   * **absolu** dans la note. Rendre une section isolément sans reporter ce
   * décalage ferait écrire chaque cellule au mauvais endroit.
   */
  it('pointe le corps de la section dans la source', () => {
    for (const s of decouperSections(NOTE)) {
      expect(NOTE.slice(s.decalage, s.decalage + s.corps.length)).toBe(s.corps)
    }
  })

  it('tient aussi quand la note commence par un titre', () => {
    const note = '## Un\n\ndu texte\n\n## Deux\n\nautre\n'
    for (const s of decouperSections(note)) {
      expect(note.slice(s.decalage, s.decalage + s.corps.length)).toBe(s.corps)
    }
  })
})

describe('la ligne de départ', () => {
  it('pointe la première ligne du corps dans la source', () => {
    const lignes = NOTE.split('\n')
    for (const s of decouperSections(NOTE)) {
      const premiere = s.corps.split('\n')[0]
      expect(lignes[s.ligneDebut]).toBe(premiere)
    }
  })
})
