import { describe, expect, it } from 'vitest'
import { decouperExtrait, MARQUE_DEBUT as D, MARQUE_FIN as F } from './search'

describe('decouperExtrait', () => {
  it('distingue les passages trouvés du reste', () => {
    expect(decouperExtrait(`avant ${D}trouve${F} après`)).toEqual([
      { text: 'avant ', trouve: false },
      { text: 'trouve', trouve: true },
      { text: ' après', trouve: false },
    ])
  })

  it('gère plusieurs correspondances', () => {
    const r = decouperExtrait(`${D}a${F} et ${D}b${F}`)
    expect(r.filter((m) => m.trouve).map((m) => m.text)).toEqual(['a', 'b'])
  })

  it('écarte les morceaux vides', () => {
    // A match at the very start produces an empty first part.
    expect(decouperExtrait(`${D}debut${F} suite`)[0]).toEqual({
      text: 'debut',
      trouve: true,
    })
  })

  it('rend un extrait sans marque tel quel', () => {
    expect(decouperExtrait('rien ici')).toEqual([{ text: 'rien ici', trouve: false }])
  })
})
