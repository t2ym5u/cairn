import { describe, expect, it } from 'vitest'
import { intentionDuClic, type Clic } from './preview-click'

const clic = (p: Partial<Clic> = {}): Clic => ({
  surCase: false,
  surLien: false,
  dansTache: false,
  selection: false,
  ...p,
})

describe('intentionDuClic', () => {
  it('ne réclame rien quand le clic ne vise rien de particulier', () => {
    expect(intentionDuClic(clic())).toBeNull()
  })

  it('coche en cliquant n’importe où sur la ligne de la tâche', () => {
    expect(intentionDuClic(clic({ dansTache: true }))).toBe('tache')
  })

  /*
   * L'ordre est toute la règle : un lien dans le texte d'une tâche doit
   * continuer de mener quelque part, pas cocher la tâche.
   */
  it('laisse le lien gagner sur la ligne', () => {
    expect(intentionDuClic(clic({ dansTache: true, surLien: true }))).toBe('lien')
  })

  it('laisse la case gagner sur tout le reste', () => {
    expect(intentionDuClic(clic({ surCase: true, surLien: true, dansTache: true }))).toBe(
      'case',
    )
  })

  it('ne coche pas au relâchement d’une sélection de texte', () => {
    expect(intentionDuClic(clic({ dansTache: true, selection: true }))).toBeNull()
  })

  /*
   * La sélection ne protège que la ligne : relâcher sur la case elle-même,
   * ou sur un lien, reste une visée délibérée.
   */
  it('ne laisse pas une sélection désarmer la case ni le lien', () => {
    expect(intentionDuClic(clic({ surCase: true, selection: true }))).toBe('case')
    expect(intentionDuClic(clic({ surLien: true, selection: true }))).toBe('lien')
  })
})
