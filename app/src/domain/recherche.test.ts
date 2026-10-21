import { describe, expect, it } from 'vitest'
import { decouperExtrait, MARQUE_DEBUT as D, MARQUE_FIN as F } from './recherche'

describe('decouperExtrait', () => {
  it('distingue les passages trouvés du reste', () => {
    expect(decouperExtrait(`avant ${D}trouve${F} après`)).toEqual([
      { texte: 'avant ', trouve: false },
      { texte: 'trouve', trouve: true },
      { texte: ' après', trouve: false },
    ])
  })

  it('gère plusieurs correspondances', () => {
    const r = decouperExtrait(`${D}a${F} et ${D}b${F}`)
    expect(r.filter((m) => m.trouve).map((m) => m.texte)).toEqual(['a', 'b'])
  })

  it('écarte les morceaux vides', () => {
    // Une correspondance en tête produit un premier morceau vide.
    expect(decouperExtrait(`${D}debut${F} suite`)[0]).toEqual({ texte: 'debut', trouve: true })
  })

  it('rend un extrait sans marque tel quel', () => {
    expect(decouperExtrait('rien ici')).toEqual([{ texte: 'rien ici', trouve: false }])
  })
})
