import { describe, expect, it } from 'vitest'
import type { Entree, Operation } from './journal'
import { estRefus, reparation } from './undo'

const e = (op: Operation): Entree[] => [{ at: '2026-10-27T10:00:00.000Z', op }]
const rien = () => false
const tout = () => true
const sauf =
  (...absents: string[]) =>
  (id: string) =>
    !absents.includes(id)

describe('rien à défaire', () => {
  it('refuse sur un journal vide', () => {
    expect(reparation([], tout)).toEqual({ raison: 'rien' })
  })
})

describe('renommage', () => {
  const op: Operation = { kind: 'rename', id: 'a.md', to: 'b.md', links: ['x.md'] }

  it('remet la note à son nom, et les liens avec', () => {
    expect(reparation(e(op), sauf('a.md'))).toEqual({
      kind: 'renommer',
      de: 'b.md',
      vers: 'a.md',
      liens: ['x.md'],
    })
  })

  /**
   * La vérification qui vaut plus que la fonctionnalité : une annulation qui
   * détruit est pire que pas d'annulation.
   */
  it('refuse si une note porte à nouveau l’ancien nom', () => {
    expect(reparation(e(op), tout)).toEqual({ raison: 'perime', op })
  })

  it('refuse si la note renommée a disparu depuis', () => {
    expect(reparation(e(op), rien)).toEqual({ raison: 'perime', op })
  })
})

describe('suppression', () => {
  it('recrée la note depuis le contenu que le journal a gardé', () => {
    const op: Operation = { kind: 'delete', id: 'a.md', contenu: '# A\n' }
    expect(reparation(e(op), rien)).toEqual({
      kind: 'recreer',
      id: 'a.md',
      contenu: '# A\n',
    })
  })

  it('refuse si le journal n’a pas gardé le contenu', () => {
    const op: Operation = { kind: 'delete', id: 'a.md' }
    expect(reparation(e(op), rien)).toEqual({ raison: 'irreversible', op })
  })

  it('refuse si une note a repris l’identifiant', () => {
    const op: Operation = { kind: 'delete', id: 'a.md', contenu: '# A\n' }
    expect(reparation(e(op), tout)).toEqual({ raison: 'perime', op })
  })
})

describe('tags', () => {
  it('défait une fusion : remet l’ancien tag, retire le nouveau', () => {
    const op: Operation = {
      kind: 'tag-rename',
      from: 'veille',
      to: 'veille-techno',
      notes: ['a.md', 'b.md'],
    }
    expect(reparation(e(op), tout)).toEqual({
      kind: 'retablirTag',
      tag: 'veille',
      retirer: 'veille-techno',
      notes: ['a.md', 'b.md'],
    })
  })

  it('défait une suppression : remet le tag, sans rien retirer', () => {
    const op: Operation = { kind: 'tag-delete', from: 'veille', notes: ['a.md'] }
    expect(reparation(e(op), tout)).toEqual({
      kind: 'retablirTag',
      tag: 'veille',
      retirer: undefined,
      notes: ['a.md'],
    })
  })
})

describe('extraction', () => {
  const op: Operation = { kind: 'extract', meeting: 'r.md', created: ['a.md', 'b.md'] }

  it('supprime ce qu’elle a créé', () => {
    expect(reparation(e(op), tout)).toEqual({ kind: 'supprimer', ids: ['a.md', 'b.md'] })
  })

  /** Une note déjà retravaillée appartient à son auteur : on n'y touche plus. */
  it('ne supprime que ce qui existe encore', () => {
    expect(reparation(e(op), sauf('a.md'))).toEqual({ kind: 'supprimer', ids: ['b.md'] })
  })

  it('refuse quand plus rien ne subsiste', () => {
    expect(reparation(e(op), rien)).toEqual({ raison: 'perime', op })
  })
})

describe('ce qu’on ne défait pas', () => {
  /**
   * Créer une note et ouvrir un coffre ne sont pas des erreurs : supprimer
   * ce que quelqu'un vient de faire serait une surprise pire que de le laisser.
   */
  it('refuse une création et une ouverture de coffre', () => {
    for (const op of [
      { kind: 'create', id: 'a.md' },
      { kind: 'vault', path: '/coffre' },
    ] as Operation[]) {
      const r = reparation(e(op), tout)
      expect(estRefus(r) && r.raison).toBe('irreversible')
    }
  })
})

describe('annuler une annulation', () => {
  /**
   * Enchaîner une annulation sur une annulation, c'est un rétablissement — et
   * un bouton qui alterne entre deux sens est un bouton auquel personne ne se
   * fie. L'historique reste complet pour autant.
   */
  it('refuse', () => {
    const op: Operation = { kind: 'undo', quoi: 'un renommage' }
    const r = reparation(e(op), tout)
    expect(estRefus(r) && r.raison).toBe('irreversible')
  })
})
