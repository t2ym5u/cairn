/** @vitest-environment jsdom */
import { describe, expect, it } from 'vitest'
import { apply, DEFAULTS, normalise, openingMode } from './settings'

describe('normalise', () => {
  it('fills in a partial configuration', () => {
    expect(normalise({ theme: 'sombre' })).toEqual({ ...DEFAULTS, theme: 'sombre' })
  })

  it('rejects an out-of-list value in favour of the default', () => {
    expect(normalise({ theme: 'fluo' }).theme).toBe('system')
    expect(normalise({ moteurExtraction: 'gpt' }).moteurExtraction).toBe('ollama')
  })

  it('rejects a colour that is not a six-digit hexadecimal', () => {
    expect(normalise({ accent: 'red' }).accent).toBe(DEFAULTS.accent)
    expect(normalise({ accent: '#abc' }).accent).toBe(DEFAULTS.accent)
    expect(normalise({ accent: '#A1B2C3' }).accent).toBe('#A1B2C3')
  })

  it('clamps the numeric values', () => {
    expect(normalise({ tailleTexte: 2 }).tailleTexte).toBe(DEFAULTS.tailleTexte)
    expect(normalise({ tailleTexte: 999 }).tailleTexte).toBe(DEFAULTS.tailleTexte)
    expect(normalise({ tailleTexte: 18 }).tailleTexte).toBe(18)
    expect(normalise({ dormantThreshold: 0 }).dormantThreshold).toBe(30)
    expect(normalise({ largeurTexte: 100 }).largeurTexte).toBe(DEFAULTS.largeurTexte)
    expect(normalise({ largeurTexte: 900 }).largeurTexte).toBe(900)
    // 0 is the full-width sentinel; it must survive the range clamping.
    expect(normalise({ largeurTexte: 0 }).largeurTexte).toBe(0)
    // No sentinel here: a panel dragged shut is a panel one cannot get back.
    expect(normalise({ largeurSidebar: 0 }).largeurSidebar).toBe(
      DEFAULTS.largeurSidebar,
    )
    expect(normalise({ largeurSidebar: 9000 }).largeurSidebar).toBe(
      DEFAULTS.largeurSidebar,
    )
    expect(normalise({ largeurSidebar: 320 }).largeurSidebar).toBe(320)
  })

  it('survives any input whatsoever', () => {
    // A corrupted configuration must never keep the app from starting.
    expect(normalise(null)).toEqual(DEFAULTS)
    expect(normalise('nimporte quoi')).toEqual(DEFAULTS)
    expect(normalise([1, 2])).toEqual(DEFAULTS)
  })

  it('refuses an empty Ollama model', () => {
    expect(normalise({ ollamaModel: '   ' }).ollamaModel).toBe(DEFAULTS.ollamaModel)
  })
})

describe('appliquer', () => {
  it('removes data-theme in system mode, to let the OS decide', () => {
    const el = document.createElement('html')
    el.setAttribute('data-theme', 'dark')
    apply({ ...DEFAULTS, theme: 'system' }, el)
    expect(el.hasAttribute('data-theme')).toBe(false)
  })

  it('sets data-theme for an explicit choice', () => {
    const el = document.createElement('html')
    apply({ ...DEFAULTS, theme: 'sombre' }, el)
    expect(el.getAttribute('data-theme')).toBe('dark')
    apply({ ...DEFAULTS, theme: 'clair' }, el)
    expect(el.getAttribute('data-theme')).toBe('light')
  })

  it('exposes the accent as a CSS variable', () => {
    const el = document.createElement('html')
    apply({ ...DEFAULTS, accent: '#112233' }, el)
    expect(el.style.getPropertyValue('--th-accent')).toBe('#112233')
  })

  it('exposes the text width as a CSS variable', () => {
    const el = document.createElement('html')
    apply({ ...DEFAULTS, largeurTexte: 900 }, el)
    expect(el.style.getPropertyValue('--largeur-texte')).toBe('900px')
  })

  it('turns full width into a percentage', () => {
    const el = document.createElement('html')
    apply({ ...DEFAULTS, largeurTexte: 0 }, el)
    expect(el.style.getPropertyValue('--largeur-texte')).toBe('100%')
  })
})

describe('calendriers', () => {
  it('drops an entry with no usable URL', () => {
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

  it('returns a calendar active by default, and named', () => {
    const [c] = normalise({
      calendriers: [{ id: '1', url: 'https://a/b.ics' }],
    }).calendriers
    expect(c).toEqual({
      id: '1',
      name: 'Calendar',
      url: 'https://a/b.ics',
      active: true,
    })
  })

  it('returns an empty list for a value that is not an array', () => {
    expect(normalise({ calendriers: 'oups' }).calendriers).toEqual([])
  })
})

describe('custom theme', () => {
  it('sets the requested base, then overwrites the redefined tokens', () => {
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

  it('cleans up the tokens of a previous theme', () => {
    // Without this cleanup, removing a colour would leave it stuck on the document.
    const el = document.createElement('html')
    apply({ ...DEFAULTS, theme: 'custom', palette: { fond: '#101010' } }, el)
    apply({ ...DEFAULTS, theme: 'clair' }, el)
    expect(el.style.getPropertyValue('--th-fond')).toBe('')
  })

  it('ignores an unknown or malformed token', () => {
    const r = normalise({
      palette: { fond: '#aabbcc', surface: 'bleu', inconnu: '#fff000' },
    })
    expect(r.palette).toEqual({ fond: '#aabbcc' })
  })
})

describe('coffres', () => {
  it('drops a vault with no id or no path', () => {
    const r = normalise({
      vaults: [
        { id: 'pro', name: 'Pro', path: '/Users/x/pro' },
        { id: '', name: 'Sans id', path: '/x' },
        { id: 'perso', name: 'Perso', path: '' },
      ],
    })
    expect(r.vaults.map((c) => c.id)).toEqual(['pro'])
  })

  it('cleans the id: it doubles as the index file name', () => {
    const [c] = normalise({ vaults: [{ id: '../pro!', path: '/x' }] }).vaults
    expect(c.id).toBe('pro')
  })

  it('names an anonymous vault rather than leaving it blank', () => {
    expect(normalise({ vaults: [{ id: 'a', path: '/x' }] }).vaults[0].name).toBe('Vault')
  })
})

describe('apply, the text size', () => {
  /**
   * The regression not to make twice: `root.style.fontSize` rescaled every
   * `rem` in the application, so the settings panel grew while the slider was
   * being dragged — the control moved out from under the pointer.
   */
  it('does not touch the document’s own size', () => {
    const root = document.createElement('div')
    apply({ ...DEFAULTS, tailleTexte: 22 }, root)

    expect(root.style.fontSize).toBe('')
    expect(root.style.getPropertyValue('--taille-note')).toBe('22px')
  })
})

describe('apply, the callouts', () => {
  it('writes a stylesheet, and reuses it instead of stacking them', () => {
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

    const sheets = document.head.querySelectorAll('style#callouts-perso')
    expect(sheets).toHaveLength(1)
    expect(sheets[0].textContent).toContain('--encadre-couleur:#00f')
  })
})

describe('normalise, the callouts', () => {
  it('drops a callout with no usable type or no colour', () => {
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

describe('the sidebar views', () => {
  it('start all shown, and unfolded', () => {
    expect(normalise({}).sidebarViewsHidden).toEqual([])
    expect(normalise({}).sidebarViewsFolded).toBe(false)
  })

  it('keep only views that exist', () => {
    // A view dropped from the application must not stay hidden in a stored
    // setting: the day it comes back, it would come back invisible.
    expect(
      normalise({ sidebarViewsHidden: ['gantt', 'disparue', 42] }).sidebarViewsHidden,
    ).toEqual(['gantt'])
  })

  it('do not keep the same view twice', () => {
    expect(
      normalise({ sidebarViewsHidden: ['gantt', 'gantt'] }).sidebarViewsHidden,
    ).toEqual(['gantt'])
  })

  it('fall back on nothing hidden when the stored value is not a list', () => {
    expect(normalise({ sidebarViewsHidden: 'gantt' }).sidebarViewsHidden).toEqual([])
  })
})

describe('the old spelling of « system »', () => {
  /*
   * `systeme` became `systemDark` in the English pass — a theme word stuck
   * onto a font, a language and an editor. Three of the four fields need no
   * migration at all: their default *is* `system`, so `oneOf` lands the old
   * value on the new one by itself.
   */
  it('lands on « system » by itself wherever it is the default', () => {
    const old = normalise({
      theme: 'systemDark',
      polices: { interface: 'systemDark', notes: 'systemDark', code: 'systemDark' },
      langueUI: 'systemDark',
    })
    expect(old.theme).toBe('system')
    expect(old.langueUI).toBe('system')
    expect(old.polices).toEqual({ interface: 'system', notes: 'system', code: 'system' })
  })

  /*
   * The editor is the one that would have lost something: its default is
   * `vscode`, so the old value would have fallen back onto VS Code without
   * saying so.
   */
  it('is read for the editor, whose default is something else', () => {
    expect(normalise({ editeurCode: 'systemDark' }).editeurCode).toBe('system')
    expect(normalise({ editeurCode: 'cursor' }).editeurCode).toBe('cursor')
    expect(normalise({ editeurCode: 'nano' }).editeurCode).toBe('vscode')
  })
})

describe('the project limit', () => {
  it('refuses by default: that is the decision ADR-0014 took', () => {
    expect(normalise({}).projectLimitMode).toBe('block')
  })

  it('accepts « warn », and nothing else', () => {
    expect(normalise({ projectLimitMode: 'warn' }).projectLimitMode).toBe('warn')
    expect(normalise({ projectLimitMode: 'ignore' }).projectLimitMode).toBe('block')
  })

  it('goes up to a hundred, where a real vault needs it', () => {
    expect(normalise({ projectLimit: 100 }).projectLimit).toBe(100)
    expect(normalise({ projectLimit: 200 }).projectLimit).toBe(5)
    expect(normalise({ projectLimit: 0 }).projectLimit).toBe(5)
  })
})

describe('openingMode', () => {
  it('opens a note one just created where one can type', () => {
    // Empty, or filled by a template one is about to edit: the preview of
    // either shows nothing one came for.
    expect(openingMode('apercu', true)).toBe('edition')
  })

  it('does not drag someone out of the mode they chose', () => {
    // Whoever works in Markdown by hand would be as badly served by the
    // block editor as the other way round.
    expect(openingMode('source', true)).toBe('source')
    expect(openingMode('edition', true)).toBe('edition')
  })

  it('leaves every other note alone', () => {
    expect(openingMode('apercu', false)).toBe('apercu')
  })
})

describe('the review cadence', () => {
  it('counts calendar days by default', () => {
    expect(normalise({}).cadenceRevueUnite).toBe('calendar')
  })

  it('accepts working days, and nothing else', () => {
    expect(normalise({ cadenceRevueUnite: 'working' }).cadenceRevueUnite).toBe('working')
    expect(normalise({ cadenceRevueUnite: 'ouvres' }).cadenceRevueUnite).toBe('calendar')
  })
})
