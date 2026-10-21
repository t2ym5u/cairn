/** @vitest-environment jsdom */
import { describe, expect, it } from 'vitest'
import { appliquer, DEFAUTS, normaliser } from './reglages'

describe('normaliser', () => {
  it('complète une configuration partielle', () => {
    expect(normaliser({ theme: 'sombre' })).toEqual({ ...DEFAUTS, theme: 'sombre' })
  })

  it('rejette une valeur hors liste au profit du défaut', () => {
    expect(normaliser({ theme: 'fluo' }).theme).toBe('systeme')
    expect(normaliser({ moteurExtraction: 'gpt' }).moteurExtraction).toBe('ollama')
  })

  it('rejette une couleur qui n\'est pas un hexadécimal à six chiffres', () => {
    expect(normaliser({ accent: 'red' }).accent).toBe(DEFAUTS.accent)
    expect(normaliser({ accent: '#abc' }).accent).toBe(DEFAUTS.accent)
    expect(normaliser({ accent: '#A1B2C3' }).accent).toBe('#A1B2C3')
  })

  it('borne les valeurs numériques', () => {
    expect(normaliser({ tailleTexte: 2 }).tailleTexte).toBe(DEFAUTS.tailleTexte)
    expect(normaliser({ tailleTexte: 999 }).tailleTexte).toBe(DEFAUTS.tailleTexte)
    expect(normaliser({ tailleTexte: 18 }).tailleTexte).toBe(18)
    expect(normaliser({ seuilDormant: 0 }).seuilDormant).toBe(30)
    expect(normaliser({ largeurTexte: 100 }).largeurTexte).toBe(DEFAUTS.largeurTexte)
    expect(normaliser({ largeurTexte: 900 }).largeurTexte).toBe(900)
    // 0 est la sentinelle « pleine largeur », elle doit survivre au bornage.
    expect(normaliser({ largeurTexte: 0 }).largeurTexte).toBe(0)
  })

  it('survit à n\'importe quelle entrée', () => {
    // Une configuration corrompue ne doit jamais empêcher le démarrage.
    expect(normaliser(null)).toEqual(DEFAUTS)
    expect(normaliser('nimporte quoi')).toEqual(DEFAUTS)
    expect(normaliser([1, 2])).toEqual(DEFAUTS)
  })

  it('refuse un modèle Ollama vide', () => {
    expect(normaliser({ modeleOllama: '   ' }).modeleOllama).toBe(DEFAUTS.modeleOllama)
  })
})

describe('appliquer', () => {
  it('retire data-theme en mode système pour laisser décider l\'OS', () => {
    const el = document.createElement('html')
    el.setAttribute('data-theme', 'dark')
    appliquer({ ...DEFAUTS, theme: 'systeme' }, el)
    expect(el.hasAttribute('data-theme')).toBe(false)
  })

  it('pose data-theme pour un choix explicite', () => {
    const el = document.createElement('html')
    appliquer({ ...DEFAUTS, theme: 'sombre' }, el)
    expect(el.getAttribute('data-theme')).toBe('dark')
    appliquer({ ...DEFAUTS, theme: 'clair' }, el)
    expect(el.getAttribute('data-theme')).toBe('light')
  })

  it('expose l\'accent en variable CSS', () => {
    const el = document.createElement('html')
    appliquer({ ...DEFAUTS, accent: '#112233' }, el)
    expect(el.style.getPropertyValue('--th-accent')).toBe('#112233')
  })

  it('expose la largeur de texte en variable CSS', () => {
    const el = document.createElement('html')
    appliquer({ ...DEFAUTS, largeurTexte: 900 }, el)
    expect(el.style.getPropertyValue('--largeur-texte')).toBe('900px')
  })

  it('traduit la pleine largeur en pourcentage', () => {
    const el = document.createElement('html')
    appliquer({ ...DEFAUTS, largeurTexte: 0 }, el)
    expect(el.style.getPropertyValue('--largeur-texte')).toBe('100%')
  })
})

describe('calendriers', () => {
  it('écarte une entrée sans URL exploitable', () => {
    const r = normaliser({
      calendriers: [
        { id: '1', nom: 'Pro', url: 'https://calendar.google.com/x.ics' },
        { id: '2', nom: 'Cassé', url: 'pas-une-url' },
        { id: '', nom: 'Sans id', url: 'https://a/b.ics' },
        'pas un objet',
      ],
    })
    expect(r.calendriers.map((c) => c.id)).toEqual(['1'])
  })

  it('rend un calendrier actif par défaut et nommé', () => {
    const [c] = normaliser({
      calendriers: [{ id: '1', url: 'https://a/b.ics' }],
    }).calendriers
    expect(c).toEqual({ id: '1', nom: 'Calendrier', url: 'https://a/b.ics', actif: true })
  })

  it('rend une liste vide sur une valeur qui n\'est pas un tableau', () => {
    expect(normaliser({ calendriers: 'oups' }).calendriers).toEqual([])
  })
})

describe('thème personnalisé', () => {
  it('pose la base demandée puis écrase les jetons redéfinis', () => {
    const el = document.createElement('html')
    appliquer(
      { ...DEFAUTS, theme: 'custom', baseCustom: 'sombre', palette: { fond: '#101010' } },
      el,
    )
    expect(el.getAttribute('data-theme')).toBe('dark')
    expect(el.style.getPropertyValue('--th-fond')).toBe('#101010')
    // Un jeton non redéfini reste celui de la base, donc non posé en ligne.
    expect(el.style.getPropertyValue('--th-surface')).toBe('')
  })

  it('nettoie les jetons d\'un thème précédent', () => {
    // Sans ce nettoyage, retirer une couleur la laisserait collée au document.
    const el = document.createElement('html')
    appliquer({ ...DEFAUTS, theme: 'custom', palette: { fond: '#101010' } }, el)
    appliquer({ ...DEFAUTS, theme: 'clair' }, el)
    expect(el.style.getPropertyValue('--th-fond')).toBe('')
  })

  it('ignore un jeton inconnu ou mal formé', () => {
    const r = normaliser({ palette: { fond: '#aabbcc', surface: 'bleu', inconnu: '#fff000' } })
    expect(r.palette).toEqual({ fond: '#aabbcc' })
  })
})

describe('coffres', () => {
  it('écarte un coffre sans identifiant ou sans chemin', () => {
    const r = normaliser({
      coffres: [
        { id: 'pro', nom: 'Pro', chemin: '/Users/x/pro' },
        { id: '', nom: 'Sans id', chemin: '/x' },
        { id: 'perso', nom: 'Perso', chemin: '' },
      ],
    })
    expect(r.coffres.map((c) => c.id)).toEqual(['pro'])
  })

  it('nettoie l\'identifiant : il sert de nom de fichier d\'index', () => {
    const [c] = normaliser({ coffres: [{ id: '../pro!', chemin: '/x' }] }).coffres
    expect(c.id).toBe('pro')
  })

  it('nomme un coffre anonyme plutôt que de le laisser vide', () => {
    expect(normaliser({ coffres: [{ id: 'a', chemin: '/x' }] }).coffres[0].nom).toBe('Coffre')
  })
})
