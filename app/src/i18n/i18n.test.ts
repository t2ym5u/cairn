/**
 * The multi-language rules, checked rather than written down.
 *
 * A translation decays silently: a string hard-coded into a template stays
 * French for ever with nothing to protest, and a feature key slipped into the
 * global catalogue only shows up on the day the feature is deleted. These four
 * tests are the net.
 */
import { describe, expect, it } from 'vitest'
import { FEATURES } from '../features'
import { catalogue } from './index'
import en from './en'
import fr from './fr'

/** Templates *and* modules: a label table lives in a `.ts`. */
const SOURCES = import.meta.glob(['../**/*.vue', '../**/*.ts'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

const camel = (id: string) =>
  id
    .split('-')
    .map((p, i) => (i ? p[0].toUpperCase() + p.slice(1) : p))
    .join('')

describe('the catalogues', () => {
  it('cover the same keys in both languages', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(fr).sort())
    for (const f of FEATURES) {
      if (!f.messages) continue
      expect({ [f.id]: Object.keys(f.messages.en ?? {}).sort() }).toEqual({
        [f.id]: Object.keys(f.messages.fr ?? {}).sort(),
      })
    }
  })

  /**
   * The rule laid down with the isolation: a feature carries its own strings.
   * Without this test, nothing stops one being dropped in the global
   * catalogue — and deleting the feature would then leave an orphan key.
   */
  it('file every feature key under its id', () => {
    for (const f of FEATURES) {
      for (const langue of Object.values(f.messages ?? {})) {
        for (const cle of Object.keys(langue)) {
          expect({ [f.id]: cle.startsWith(`${camel(f.id)}.`) }).toEqual({ [f.id]: true })
        }
      }
    }
  })

  it('leave no feature key in the core catalogue', () => {
    const prefixes = FEATURES.map((f) => `${camel(f.id)}.`)
    const intruses = Object.keys(fr).filter((c) => prefixes.some((p) => c.startsWith(p)))
    expect(intruses).toEqual([])
  })

  it('merge core and features without losing a key', () => {
    const tout = catalogue('en')
    expect(Object.keys(tout).length).toBeGreaterThan(Object.keys(en).length)
    for (const c of Object.keys(en)) expect(tout).toHaveProperty(c)
    for (const f of FEATURES) {
      for (const c of Object.keys(f.messages?.en ?? {})) expect(tout).toHaveProperty(c)
    }
  })

  it('have no dead key: everything translated is called', () => {
    // We pick up every key-shaped string, not only the `t('…')` ones: a key
    // also travels through a ternary or a variable. Too wide makes the test
    // lenient, which is the right way to err for a dead key.
    const appels = new Set<string>()
    for (const [chemin, texte] of Object.entries(SOURCES)) {
      // The catalogues themselves do not count: a key is not alive because it
      // is translated, but because someone asks for it. Beware the path shape:
      // the core catalogues come out of the glob as `./fr.ts`, the features'
      // as `../features/x/i18n/fr.ts`. A pattern demanding the `i18n/` segment
      // let the core ones through, so every core key validated itself and the
      // test watched nothing for them.
      if (/(?:^\.\/|\/i18n\/)(fr|en)\.ts$/.test(chemin)) continue
      for (const m of texte.matchAll(/'([a-z][\w-]*(?:\.[\w-]+)+)'/g)) appels.add(m[1])
      // Built keys, such as `settings.langue.${l}`. The pattern is anchored on
      // the backtick: without that anchor, any fragment of a template literal
      // — an « s » — became a prefix that validated everything.
      for (const m of texte.matchAll(/`([a-z][\w-]*(?:\.[\w-]+)*\.)\$\{/g))
        appels.add(m[1])
      // A `select`'s options are translated under their prefix, by a key built
      // entirely: `${c.optionsPrefixe}.${o}`.
      for (const m of texte.matchAll(/optionsPrefixe: '(\w+)'/g)) appels.add(`${m[1]}.`)
    }
    const vivante = (c: string) =>
      appels.has(c) || [...appels].some((a) => a && c.startsWith(a))

    expect(Object.keys(fr).filter((c) => !vivante(c))).toEqual([])
    for (const f of FEATURES) {
      const mortes = Object.keys(f.messages?.fr ?? {}).filter((c) => !vivante(c))
      expect({ [f.id]: mortes }).toEqual({ [f.id]: [] })
    }
  })

  /**
   * The other direction, and the one that shows: a key asked for and never
   * translated falls back to its own name, so the interface displays
   * `onboarding.open` where a label should be. A rename pass is enough to
   * produce one — which is exactly how it happened.
   *
   * Here the net is narrow on purpose, `t('…')` and nothing else: the wide
   * capture used above sweeps up module paths and every other dotted string,
   * and would report them all as untranslated.
   */
  it('have no missing key: everything called is translated', () => {
    const tout = catalogue('fr')
    const absentes = new Set<string>()
    for (const [chemin, texte] of Object.entries(SOURCES)) {
      // A test hands `t` its own two-key catalogue; its keys answer to nothing
      // here, and demanding them would only teach the net to cry wolf.
      if (/\.test\.ts$/.test(chemin)) continue
      for (const m of texte.matchAll(/(?<![\w$.])t\('([^'\n]+)'/g))
        if (!(m[1] in tout)) absentes.add(`${chemin}: ${m[1]}`)
      /*
       * And the second shape, which is how `sidebar.review` got onto the
       * screen as itself: a key does not always reach `t` as a literal. The
       * tables that drive the sidebar, the buckets and the editable fields
       * declare it as `label:`, and `t(v.label)` tells this net nothing.
       *
       * Still narrow — a `label` whose value is key-shaped, and nothing else —
       * because a net that cries wolf gets switched off.
       */
      for (const m of texte.matchAll(
        /\b(?:label|labelKey)\??:\s*'([a-z][\w-]*(?:\.[\w-]+)+)'/g,
      ))
        if (!(m[1] in tout)) absentes.add(`${chemin}: ${m[1]}`)
      /*
       * And the third shape, which caught `theme.systemDark`: a table of keys
       * held as plain values — `{ systemDark: 'theme.systemDark', clair:
       * 'theme.light' }` — reached through `t(THEME_LABEL[x])`.
       *
       * Narrowed by the namespace rather than by the syntax: a key-shaped
       * value is only demanded when the catalogue **already owns** its first
       * segment. `theme.` exists, so `theme.systemDark` must; `node.fs` or
       * `window.matchMedia` own no namespace and are never asked about. It is
       * the typo-inside-a-known-family that this catches, which is the one
       * that keeps happening.
       */
      const namespaces = new Set(
        Object.keys(tout)
          .map((c) => c.slice(0, c.indexOf('.') + 1))
          .filter(Boolean),
      )
      for (const m of texte.matchAll(/:\s*'([a-z][\w-]*\.[\w-]+(?:\.[\w-]+)*)'/g)) {
        const prefixe = `${m[1].slice(0, m[1].indexOf('.'))}.`
        if (namespaces.has(prefixe) && !(m[1] in tout)) absentes.add(`${chemin}: ${m[1]}`)
      }
    }
    expect([...absentes]).toEqual([])
  })
})

describe('the roots', () => {
  /*
   * Vue's `inject` reads the parent's provisions, never the component's own.
   * A root that provides the translator and reads it back with `useT()` gets
   * the French fallback: the top bar of `App.vue` stayed in French in the
   * English interface (2026-12-30).
   */
  it('do not read back with useT() the translator they provide', () => {
    const offenders = Object.entries(SOURCES)
      .filter(([path]) => path.endsWith('.vue'))
      .filter(([, text]) => /provideI18n\(/.test(text) && /=\s*useT\(\)/.test(text))
      .map(([path]) => path)
    expect(offenders).toEqual([])
  })
})

describe('the scripts', () => {
  /**
   * Label tables are the second place where French grows back.
   *
   * One exception we own up to: language names, written in their own language
   * — someone who fell into the wrong one must recognise theirs.
   */
  const TOLERE = ['Système / System', 'Français']

  it('keep no hard-coded French label', () => {
    const fautifs: string[] = []
    for (const [chemin, brut] of Object.entries(SOURCES)) {
      if (!chemin.endsWith('.vue')) continue
      const i = brut.indexOf('<template>')
      const script = (i < 0 ? brut : brut.slice(0, i))
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/[^\n]*/g, '')
      /*
       * Single quotes **and** backticks. The net read only the first, so two
       * sentences lived for months inside template literals: « Aucune note ne
       * correspond à … » and the message shown when an editor fails to load.
       * A message built from a value is still a message.
       */
      const chaines = [
        ...script.matchAll(/'((?:[^'\\\n]|\\.)*)'/g),
        ...script.matchAll(/`((?:[^`\\]|\\.)*)`/g),
      ]
      for (const m of chaines) {
        const v = m[1]
        if (!/[àâäçéèêëîïôöùûüÿœæÀÂÄÇÉÈÊËÎÏÔÖÙÛÜŸŒÆ]/.test(v)) continue
        if (TOLERE.includes(v)) continue
        fautifs.push(`${chemin}: ${v.slice(0, 50)}`)
      }
    }
    expect(fautifs).toEqual([])
  })
})

describe('the templates', () => {
  /**
   * The test that keeps the translation from rotting.
   *
   * An accent in a text node or a `title=` means a hard-coded string: it would
   * stay French in the English interface. HTML comments and the content of
   * `<code>` do not count.
   */
  it('no longer contain hard-coded French', () => {
    const fautifs: string[] = []
    for (const [chemin, brut] of Object.entries(SOURCES)) {
      if (!chemin.endsWith('.vue')) continue
      const i = brut.indexOf('<template>')
      const j = brut.lastIndexOf('</template>')
      if (i < 0 || j <= i) continue
      const tpl = brut
        .slice(i + 10, j)
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/<code[\s\S]*?<\/code>/g, '')
        .replace(/<pre[\s\S]*?<\/pre>/g, '')
        // Vue expressions are code, not displayed text.
        .replace(/\{\{[\s\S]*?\}\}/g, '')
        .replace(/\s(?::|@|v-)[\w:.-]+="[^"]*"/g, '')
      for (const ligne of tpl.split('\n')) {
        if (/[àâäçéèêëîïôöùûüÿœæÀÂÄÇÉÈÊËÎÏÔÖÙÛÜŸŒÆ]/.test(ligne)) {
          fautifs.push(`${chemin}: ${ligne.trim().slice(0, 70)}`)
        }
      }
    }
    expect(fautifs).toEqual([])
  })

  /**
   * The same decay, in French that happens to carry no accent.
   *
   * Four strings had walked straight through the test above — « aucun coffre
   * ouvert », « Masquer le panneau latéral », « Format Tauri, par exemple »,
   * « Transcrit le … » — because none of them needs an accent to be French.
   * An accent is a proxy for « this is prose someone typed »; function words
   * are a better one.
   *
   * Two zones, because the two defects hid in different places: the text
   * nodes, and the string literals inside a bound attribute — which the test
   * above strips wholesale, and where the sidebar's title sat.
   */
  it('contain no unaccented French either', () => {
    const MOTS =
      /\b(?:aucun|aucune|le|la|les|une|des|dans|pour|par|sans|avec|sur|vers|puis|alors|exemple|afficher|masquer|ouvert|ouverte)\b/i

    const fautifs: string[] = []
    for (const [chemin, brut] of Object.entries(SOURCES)) {
      if (!chemin.endsWith('.vue')) continue
      const i = brut.indexOf('<template>')
      const j = brut.lastIndexOf('</template>')
      if (i < 0 || j <= i) continue
      const tpl = brut
        .slice(i + 10, j)
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/<code[\s\S]*?<\/code>/g, '')
        .replace(/<pre[\s\S]*?<\/pre>/g, '')

      // The text nodes: what sits between a `>` and the next `<`.
      const sansAttributs = tpl.replace(/\{\{[\s\S]*?\}\}/g, '').replace(/<[^>]*>/g, '\n')
      for (const ligne of sansAttributs.split('\n')) {
        if (MOTS.test(ligne)) fautifs.push(`${chemin}: ${ligne.trim().slice(0, 70)}`)
      }

      // And the literals inside a bound attribute, where a ternary can hide a
      // whole sentence. Class lists are design tokens, not prose.
      for (const m of tpl.matchAll(/\s(?::|@|v-)[\w:.-]+="([^"]*)"/g)) {
        if (/^(?::)?class$/.test(m[0].trim().split('=')[0].replace(/^:/, ''))) continue
        for (const litteral of m[1].matchAll(/'([^'\n]{4,})'/g)) {
          if (MOTS.test(litteral[1]))
            fautifs.push(`${chemin}: ${litteral[1].slice(0, 70)}`)
        }
      }
    }
    expect(fautifs).toEqual([])
  })

  /*
   * The third hiding place, and the one that held the most: inside the
   * moustaches.
   *
   * The two tests above strip `{{ … }}` wholesale as « Vue expressions are
   * code, not displayed text ». Half of that is true — it is code — and the
   * other half is exactly backwards: a moustache is the one place whose value
   * **is** the displayed text. Seven labels lived there, from « Enregistrer »
   * to « adaptateur factice », and « Fusionner » sat two files away from the
   * twin panel that had been translated properly.
   *
   * So the rule is not « no French in a moustache » — « Extraire » and
   * « Claire » carry no accent and no function word — but the stronger and
   * simpler one: **a moustache renders no prose**. What it renders comes from
   * `t()`, from the data, or from a token with no word in it. Comparison
   * operands (`x === 'clair'`) and the arguments of `t()` are code and are
   * removed first; a run of four letters in what is left is a label.
   */
  it('render no label of their own', () => {
    /**
     * Removes every `t( … )`, parentheses balanced, so the keys it carries do
     * not read as labels. Balanced and not a regular expression because the
     * arguments nest: `t('audio.stop', { duration: mmss(d) })`.
     */
    const sansT = (source: string): string => {
      let outputs = ''
      for (let i = 0; i < source.length; i++) {
        const appel = source.startsWith('t(', i) && !/[\w$.]/.test(source[i - 1] ?? '')
        if (!appel) {
          outputs += source[i]
          continue
        }
        let depth = 0
        let j = i + 1
        for (; j < source.length; j++) {
          if (source[j] === '(') depth++
          else if (source[j] === ')' && --depth === 0) break
        }
        i = j
      }
      return outputs
    }

    const MOT = /[A-Za-zÀ-ÿ]{4}/

    const fautifs: string[] = []
    for (const [chemin, brut] of Object.entries(SOURCES)) {
      if (!chemin.endsWith('.vue')) continue
      const i = brut.indexOf('<template>')
      const j = brut.lastIndexOf('</template>')
      if (i < 0 || j <= i) continue
      const tpl = brut.slice(i + 10, j).replace(/<!--[\s\S]*?-->/g, '')
      for (const m of tpl.matchAll(/\{\{([\s\S]*?)\}\}/g)) {
        const code = sansT(m[1])
          // `x === 'clair'` compares, it does not display.
          .replace(/(?:===|!==|==|!=)\s*(['"`])(?:[^'"`\\]|\\.)*\1/g, '')
          .replace(/(['"`])(?:[^'"`\\]|\\.)*\1\s*(?:===|!==|==|!=)/g, '')
        for (const litteral of [
          ...code.matchAll(/'((?:[^'\\\n]|\\.)*)'/g),
          ...code.matchAll(/`((?:[^`\\]|\\.)*)`/g),
        ]) {
          // `${…}` holds an expression, not prose: only what is typed
          // between the holes counts — `${a.done}/${a.total}` writes no word.
          const ecrit = litteral[1].replace(/\$\{[^}]*\}/g, '')
          if (MOT.test(ecrit)) fautifs.push(`${chemin}: ${litteral[1].slice(0, 60)}`)
        }
      }
    }
    expect(fautifs).toEqual([])
  })
})
