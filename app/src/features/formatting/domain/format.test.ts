import { describe, expect, it } from 'vitest'
import { formater, REGLES_PAR_DEFAUT } from './format'

const f = (md: string) => formater(md, REGLES_PAR_DEFAUT)

describe('les frontières', () => {
  /**
   * La garantie qui porte tout le reste : une clôture est du code, et une
   * espace en fin de ligne y est parfois voulue.
   */
  it('ne touche jamais au contenu d’une clôture', () => {
    const md = [
      '```ts run',
      'const x = 1   ',
      '',
      '',
      '',
      '* pas une puce',
      '```',
      '',
    ].join('\n')
    expect(f(md)).toBe(md)
  })

  it('ne touche jamais au frontmatter', () => {
    const md = '---\ntitre: Un   \ntags:\n  - a\n---\ndu texte\n'
    expect(f(md)).toContain('titre: Un   ')
    expect(f(md)).toContain('  - a')
  })

  it('reprend son travail après la clôture', () => {
    expect(f('```\ntel quel   \n```\n* après\n')).toBe('```\ntel quel   \n```\n- après\n')
  })

  it('tolère une clôture jamais refermée sans tout réécrire', () => {
    const md = '# Titre\n\n```ts\ndu code   \n'
    expect(f(md)).toContain('du code   ')
  })
})

describe('les règles', () => {
  it('unifie les puces sur `-`', () => {
    expect(f('* un\n+ deux\n- trois\n')).toBe('- un\n- deux\n- trois\n')
  })

  it('laisse une liste numérotée tranquille', () => {
    expect(f('1. un\n2. deux\n')).toBe('1. un\n2. deux\n')
  })

  it('retire les espaces de fin', () => {
    expect(f('du texte   \n')).toBe('du texte\n')
  })

  /**
   * Deux espaces en fin de ligne sont un retour à la ligne dur — la
   * construction la plus ancienne et la moins visible de Markdown. La
   * supprimer joindrait deux lignes que l'auteur a voulues séparées.
   */
  it('préserve un retour à la ligne dur, en le normalisant à deux espaces', () => {
    expect(f('une ligne    \nla suivante\n')).toBe('une ligne  \nla suivante\n')
  })

  it('réduit les lignes vides à une seule', () => {
    expect(f('un\n\n\n\n\ndeux\n')).toBe('un\n\ndeux\n')
  })

  it('aère les titres des deux côtés', () => {
    expect(f('du texte\n## Titre\nla suite\n')).toBe('du texte\n\n## Titre\n\nla suite\n')
  })

  it('n’ajoute rien devant un titre en tête de note', () => {
    expect(f('# Titre\n\ndu texte\n')).toBe('# Titre\n\ndu texte\n')
  })

  it('termine par exactement un saut de ligne', () => {
    expect(f('du texte')).toBe('du texte\n')
    expect(f('du texte\n\n\n')).toBe('du texte\n')
  })

  it('laisse une note vide vide, plutôt que d’y mettre un saut de ligne', () => {
    expect(f('')).toBe('')
    expect(f('\n\n')).toBe('')
  })
})

describe('les constructions du produit', () => {
  /** Ce qu'un formateur générique détruirait. */
  it('n’échappe ni wikilink, ni encadré, ni tâche, ni bloc de requête', () => {
    const md = [
      '> [!attention]',
      '> Voir [[projets/refonte]] et [[notes/x|un alias]].',
      '',
      '- [ ] une tâche',
      '- [x] une faite',
      '',
      '```hub',
      'titre: Actions',
      'vue: table',
      '```',
      '',
    ].join('\n')
    expect(f(md)).toBe(md)
  })
})

describe('idempotence', () => {
  /**
   * Un formatage qui ne converge pas réécrit la note à chaque enregistrement
   * et pollue l'historique Git sans rien changer.
   */
  it('converge : un second passage ne modifie plus rien', () => {
    const md = '# A\ndu texte   \n\n\n\n* un\n+ deux\n## B\nfin'
    const une = f(md)
    expect(f(une)).toBe(une)
  })
})

describe('les règles se désactivent une à une', () => {
  it('respecte un format désactivé', () => {
    const md = '* un\n'
    expect(formater(md, { ...REGLES_PAR_DEFAUT, puces: false })).toBe(md)
  })

  it('ne fait rien quand tout est désactivé', () => {
    const md = '# A\ndu texte   \n\n\n\n* un'
    const aucune = {
      puces: false,
      espacesFinaux: false,
      lignesVides: false,
      titres: false,
      finDeFichier: false,
    }
    expect(formater(md, aucune)).toBe(md)
  })
})
