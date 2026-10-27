/** @vitest-environment jsdom */
import { describe, expect, it } from 'vitest'
import { apply, DEFAULTS, normalise } from './settings'

describe('normaliser', () => {
  it('complète une configuration partielle', () => {
    expect(normalise({ theme: 'sombre' })).toEqual({ ...DEFAULTS, theme: 'sombre' })
  })

  it('rejette une valeur hors liste au profit du défaut', () => {
    expect(normalise({ theme: 'fluo' }).theme).toBe('systeme')
    expect(normalise({ moteurExtraction: 'gpt' }).moteurExtraction).toBe('ollama')
  })

  it("rejette une couleur qui n'est pas un hexadécimal à six chiffres", () => {
    expect(normalise({ accent: 'red' }).accent).toBe(DEFAULTS.accent)
    expect(normalise({ accent: '#abc' }).accent).toBe(DEFAULTS.accent)
    expect(normalise({ accent: '#A1B2C3' }).accent).toBe('#A1B2C3')
  })

  it('borne les valeurs numériques', () => {
    expect(normalise({ tailleTexte: 2 }).tailleTexte).toBe(DEFAULTS.tailleTexte)
    expect(normalise({ tailleTexte: 999 }).tailleTexte).toBe(DEFAULTS.tailleTexte)
    expect(normalise({ tailleTexte: 18 }).tailleTexte).toBe(18)
    expect(normalise({ dormantThreshold: 0 }).dormantThreshold).toBe(30)
    expect(normalise({ largeurTexte: 100 }).largeurTexte).toBe(DEFAULTS.largeurTexte)
    expect(normalise({ largeurTexte: 900 }).largeurTexte).toBe(900)
    // 0 is the full-width sentinel; it must survive the range clamping.
    expect(normalise({ largeurTexte: 0 }).largeurTexte).toBe(0)
  })

  it("survit à n'importe quelle entrée", () => {
    // A corrupted configuration must never keep the app from starting.
    expect(normalise(null)).toEqual(DEFAULTS)
    expect(normalise('nimporte quoi')).toEqual(DEFAULTS)
    expect(normalise([1, 2])).toEqual(DEFAULTS)
  })

  it('refuse un modèle Ollama vide', () => {
    expect(normalise({ ollamaModel: '   ' }).ollamaModel).toBe(DEFAULTS.ollamaModel)
  })
})

describe('appliquer', () => {
  it("retire data-theme en mode système pour laisser décider l'OS", () => {
    const el = document.createElement('html')
    el.setAttribute('data-theme', 'dark')
    apply({ ...DEFAULTS, theme: 'systeme' }, el)
    expect(el.hasAttribute('data-theme')).toBe(false)
  })

  it('pose data-theme pour un choix explicite', () => {
    const el = document.createElement('html')
    apply({ ...DEFAULTS, theme: 'sombre' }, el)
    expect(el.getAttribute('data-theme')).toBe('dark')
    apply({ ...DEFAULTS, theme: 'clair' }, el)
    expect(el.getAttribute('data-theme')).toBe('light')
  })

  it("expose l'accent en variable CSS", () => {
    const el = document.createElement('html')
    apply({ ...DEFAULTS, accent: '#112233' }, el)
    expect(el.style.getPropertyValue('--th-accent')).toBe('#112233')
  })

  it('expose la largeur de texte en variable CSS', () => {
    const el = document.createElement('html')
    apply({ ...DEFAULTS, largeurTexte: 900 }, el)
    expect(el.style.getPropertyValue('--largeur-texte')).toBe('900px')
  })

  it('traduit la pleine largeur en pourcentage', () => {
    const el = document.createElement('html')
    apply({ ...DEFAULTS, largeurTexte: 0 }, el)
    expect(el.style.getPropertyValue('--largeur-texte')).toBe('100%')
  })
})

describe('calendriers', () => {
  it('écarte une entrée sans URL exploitable', () => {
    const r = normalise({
      calendriers: [
        { id: '1', name: 'Pro', url: 'https://calendar.google.com/x.ics' },
        { id: '2', name: 'Cassé', url: 'pas-une-url' },
        { id: '', name: 'Sans id', url: 'https://a/b.ics' },
        'pas un objet',
      ],
    })
    expect(r.calendriers.map((c) => c.id)).toEqual(['1'])
  })

  it('rend un calendrier actif par défaut et nommé', () => {
    const [c] = normalise({
      calendriers: [{ id: '1', url: 'https://a/b.ics' }],
    }).calendriers
    expect(c).toEqual({
      id: '1',
      name: 'Calendrier',
      url: 'https://a/b.ics',
      active: true,
    })
  })

  it("rend une liste vide sur une valeur qui n'est pas un tableau", () => {
    expect(normalise({ calendriers: 'oups' }).calendriers).toEqual([])
  })
})

describe('thème personnalisé', () => {
  it('pose la base demandée puis écrase les tokens redéfinis', () => {
    const el = document.createElement('html')
    apply(
      {
        ...DEFAULTS,
        theme: 'custom',
        baseCustom: 'sombre',
        palette: { fond: '#101010' },
      },
      el,
    )
    expect(el.getAttribute('data-theme')).toBe('dark')
    expect(el.style.getPropertyValue('--th-fond')).toBe('#101010')
    // A token left alone comes from the base, so it is not set inline.
    expect(el.style.getPropertyValue('--th-surface')).toBe('')
  })

  it("nettoie les tokens d'un thème précédent", () => {
    // Without this cleanup, removing a colour would leave it stuck on the document.
    const el = document.createElement('html')
    apply({ ...DEFAULTS, theme: 'custom', palette: { fond: '#101010' } }, el)
    apply({ ...DEFAULTS, theme: 'clair' }, el)
    expect(el.style.getPropertyValue('--th-fond')).toBe('')
  })

  it('ignore un token inconnu ou mal formé', () => {
    const r = normalise({
      palette: { fond: '#aabbcc', surface: 'bleu', inconnu: '#fff000' },
    })
    expect(r.palette).toEqual({ fond: '#aabbcc' })
  })
})

describe('coffres', () => {
  it('écarte un coffre sans freeId ou sans chemin', () => {
    const r = normalise({
      vaults: [
        { id: 'pro', name: 'Pro', path: '/Users/x/pro' },
        { id: '', name: 'Sans id', path: '/x' },
        { id: 'perso', name: 'Perso', path: '' },
      ],
    })
    expect(r.vaults.map((c) => c.id)).toEqual(['pro'])
  })

  it("nettoie l'freeId : il sert de nom de fichier d'index", () => {
    const [c] = normalise({ vaults: [{ id: '../pro!', path: '/x' }] }).vaults
    expect(c.id).toBe('pro')
  })

  it('nomme un coffre anonyme plutôt que de le laisser vide', () => {
    expect(normalise({ vaults: [{ id: 'a', path: '/x' }] }).vaults[0].name).toBe('Coffre')
  })
})

describe('apply, la taille du texte', () => {
  /**
   * La régression à ne pas refaire : `root.style.fontSize` redimensionnait
   * chaque `rem` de l'application, donc le panneau de réglages grandissait
   * pendant qu'on tirait le curseur — le contrôle fuyait sous le pointeur.
   */
  it('ne touche pas à la taille du document', () => {
    const root = document.createElement('div')
    apply({ ...DEFAULTS, tailleTexte: 22 }, root)

    expect(root.style.fontSize).toBe('')
    expect(root.style.getPropertyValue('--taille-note')).toBe('22px')
  })
})

describe('apply, les encadrés', () => {
  it('écrit une feuille de styles, et la réutilise au lieu de l’empiler', () => {
    const root = document.createElement('div')
    document.head.innerHTML = ''

    apply(
      { ...DEFAULTS, callouts: [{ type: 'rituel', couleur: '#0a0', icone: '☕' }] },
      root,
    )
    apply(
      { ...DEFAULTS, callouts: [{ type: 'rituel', couleur: '#00f', icone: '☕' }] },
      root,
    )

    const feuilles = document.head.querySelectorAll('style#callouts-perso')
    expect(feuilles).toHaveLength(1)
    expect(feuilles[0].textContent).toContain('--encadre-couleur:#00f')
  })
})

describe('normalise, les encadrés', () => {
  it('écarte un encadré sans type utilisable ou sans couleur', () => {
    const r = normalise({
      callouts: [
        { type: 'bon', couleur: '#0a0', icone: '☕' },
        { type: 'sans couleur' },
        { type: '', couleur: '#0a0' },
      ],
    })
    expect(r.callouts.map((e) => e.type)).toEqual(['bon'])
  })
})
