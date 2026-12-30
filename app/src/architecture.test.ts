/**
 * The layering rules, checked rather than written down.
 *
 * ADR-0002 states a hygiene rule — « no `@tauri-apps/*` import outside the
 * adapters » — which until now held by discipline alone. A rule that holds by
 * discipline alone is exactly what this product holds against Obsidian; it may
 * as well apply to its own code.
 */
import { describe, expect, it } from 'vitest'

/**
 * Sources read through Vite rather than `node:fs`: the rule is about what the
 * bundler resolves, and the test then needs no Node API at all.
 */
const SOURCES = import.meta.glob('./**/*.{ts,vue}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

const ALL = Object.entries(SOURCES)
  .filter(([rel]) => !rel.endsWith('.test.ts'))
  .map(([rel, textOf]) => ({ rel: rel.replace(/^\.\//, ''), textOf }))

/** Every module a source imports, as written. */
const imports = (textOf: string): string[] =>
  [...textOf.matchAll(/from\s+['"]([^'"]+)['"]/g)].map((m) => m[1])

/** Resolves `../ui/Tile.vue` against the file that imports it. */
const resolve = (from: string, spec: string): string => {
  const parts = from.split('/').slice(0, -1)
  for (const step of spec.split('/')) {
    if (step === '.') continue
    else if (step === '..') parts.pop()
    else parts.push(step)
  }
  return parts.join('/')
}

const importe = (textOf: string, pattern: RegExp): boolean =>
  [...textOf.matchAll(/from\s+['"]([^'"]+)['"]/g)].some((m) => pattern.test(m[1]))

describe('the layers', () => {
  it('leaves the Tauri APIs in the adapters only', () => {
    const offenders = ALL.filter(
      (f) =>
        importe(f.textOf, /^@tauri-apps\//) &&
        !/^adapters\/tauri\//.test(f.rel) &&
        !/^features\/[^/]+\/adapters\//.test(f.rel),
    ).map((f) => f.rel)
    expect(offenders).toEqual([])
  })

  it('keeps the domain pure: it knows neither interface nor adapter', () => {
    const offenders = ALL.filter(
      (f) =>
        /(^|\/)domain\//.test(f.rel) &&
        importe(f.textOf, /(^|\/)(ui|adapters)(\/|$)|\.vue$|^@tauri-apps\//),
    ).map((f) => f.rel)
    expect(offenders).toEqual([])
  })

  /**
   * The contract of ADR-0017. A feature leaves its folder through `api.ts`
   * and `ui-api.ts` only — not to a core module, not to a sibling.
   *
   * The rule it replaces looked for `features/` in the import path, so it
   * never saw `'../../hub/domain/hub'`: two features had been reaching into a
   * third for months, the export and the cells, both for the criterion
   * parser that now lives in the core.
   */
  it('lets a feature reach the core through its API only', () => {
    const offenders: string[] = []
    for (const f of ALL) {
      const m = f.rel.match(/^features\/([^/]+)\//)
      if (!m) continue
      for (const spec of imports(f.textOf)) {
        if (!spec.startsWith('.')) continue
        const target = resolve(f.rel, spec)
        if (target.startsWith(`features/${m[1]}/`)) continue
        if (/^features\/(ui-)?api(\.ts)?$/.test(target)) continue
        // One dependency we own up to: transcription reuses the audio
        // conversion rather than keeping a second copy of it.
        if (m[1] === 'transcription' && target.startsWith('features/audio/')) continue
        offenders.push(`${f.rel} → ${spec}`)
      }
    }
    expect(offenders).toEqual([])
  })

  it("keeps a feature's domain on the pure half of the API", () => {
    const offenders = ALL.filter(
      (f) =>
        /^features\/[^/]+\/domain\//.test(f.rel) &&
        imports(f.textOf).some((s) => /(^|\/)ui-api$/.test(s)),
    ).map((f) => f.rel)
    expect(offenders).toEqual([])
  })

  it('keeps the pure half of the API pure', () => {
    const api = ALL.find((f) => f.rel === 'features/api.ts')!
    expect(imports(api.textOf).filter((s) => /(^|\/)ui\/|\.vue$|^vue$/.test(s))).toEqual(
      [],
    )
  })

  /**
   * A template ref binds **by name**: `ref="host"` reaches the script's
   * `host` and nothing else. Nothing checks that — not TypeScript, which sees
   * a string, and not `vue-tsc`. So a rename that moves the declaration and
   * leaves the attribute behind compiles, and the ref simply stays
   * `undefined`; a `!` on it then turns the silence into a crash somewhere
   * else entirely.
   *
   * That is how the English pass took the block editor and the source editor
   * down at once, each blaming a Milkdown internal.
   */
  it('binds every template ref to a variable that exists', () => {
    const offenders: string[] = []
    for (const f of ALL) {
      if (!f.rel.endsWith('.vue')) continue
      const cut = f.textOf.indexOf('<template>')
      if (cut < 0) continue
      const script = f.textOf.slice(0, cut)
      const template = f.textOf.slice(cut)
      for (const m of template.matchAll(/\sref="([A-Za-zÀ-ÿ0-9_]+)"/g)) {
        const declared = new RegExp(`\\b(?:const|let|var)\\s+${m[1]}\\b`)
        if (!declared.test(script)) offenders.push(`${f.rel}: ref="${m[1]}"`)
      }
    }
    expect(offenders).toEqual([])
  })

  /**
   * A prop binds **by name** too, and just as silently as a template ref.
   *
   * `:view-active="mainView"` on a component that declares `vueActive` is not
   * an error anywhere: Vue hands the unclaimed attribute to the root element
   * as a fallthrough, `vue-tsc` allows it for exactly that reason, and the
   * prop simply stays `undefined`. The feature then does nothing, in silence.
   *
   * Three were found this way, all of them left behind by the English pass:
   * the sidebar never marked the open view, the dashboard never wrote the
   * « d » after an age in days, and the Gantt's « closed projects » tick box
   * drew nothing.
   *
   * A component that declares no prop at all is left alone: everything on it
   * is fallthrough by design.
   */
  it('binds every prop to one the component declares', () => {
    /** The prop names of a `defineProps<{ … }>()`, nested types ignored. */
    const propsOf = (textOf: string): Set<string> => {
      const start = textOf.indexOf('defineProps<{')
      const names = new Set<string>()
      if (start < 0) return names
      let depth = 0
      let i = start + 'defineProps<'.length
      let corps = ''
      for (; i < textOf.length; i++) {
        if (textOf[i] === '{') depth++
        else if (textOf[i] === '}') {
          if (--depth === 0) break
        }
        // A nested type — `echelle: { weeks: number }` — is blanked to a
        // newline, so `weeks` never reads as a prop of its own.
        corps += depth === 1 && textOf[i] !== '{' ? textOf[i] : '\n'
      }
      for (const m of corps.matchAll(/(?:^|[;,\n])\s*(\w+)\??\s*:/g)) names.add(m[1])
      return names
    }

    /** The opening tag of `<Name …>`, read past quoted values. */
    const openings = (template: string, name: string): string[] => {
      const found: string[] = []
      const re = new RegExp(`<${name}(?=[\\s/>])`, 'g')
      for (const m of template.matchAll(re)) {
        let quote: string | null = null
        let i = m.index + m[0].length
        for (; i < template.length; i++) {
          const c = template[i]
          if (quote) {
            if (c === quote) quote = null
          } else if (c === '"' || c === "'") quote = c
          else if (c === '>') break
        }
        found.push(template.slice(m.index, i))
      }
      return found
    }

    const camel = (a: string) => a.replace(/-([a-z])/g, (_, c) => c.toUpperCase())

    /** What a root element legitimately accepts without declaring it. */
    const FALLTHROUGH = new Set(['class', 'style', 'key', 'ref', 'is', 'id', 'title'])

    const declared = new Map(ALL.map((f) => [f.rel, propsOf(f.textOf)]))

    const offenders: string[] = []
    for (const f of ALL) {
      if (!f.rel.endsWith('.vue')) continue
      const cut = f.textOf.indexOf('<template>')
      if (cut < 0) continue
      const template = f.textOf.slice(cut)
      for (const i of f.textOf
        .slice(0, cut)
        .matchAll(/import\s+(\w+)\s+from\s+['"](\.[^'"]+\.vue)['"]/g)) {
        const props = declared.get(resolve(f.rel, i[2]))
        // Unknown, or declaring nothing: everything on it is fallthrough.
        if (!props?.size) continue
        for (const tag of openings(template, i[1])) {
          for (const a of tag.matchAll(/(?:^|\s)(?::|v-bind:)([a-zA-Z0-9-]+)=/g)) {
            const nom = camel(a[1])
            if (FALLTHROUGH.has(nom) || props.has(nom)) continue
            offenders.push(`${f.rel}: <${i[1]} :${a[1]}> — ${[...props].join(', ')}`)
          }
        }
      }
    }
    expect(offenders).toEqual([])
  })

  it('registers every feature folder, and only those', async () => {
    const { FEATURES } = await import('./features')
    const folders = new Set(
      ALL.map((f) => f.rel.match(/^features\/([^/]+)\//)?.[1]).filter(Boolean),
    )
    // Both ways now: diagrams, hub blocks and quick capture used to
    // contribute outside the registry. They have a slot each (ADR-0017).
    expect([...folders].sort()).toEqual(FEATURES.map((f) => f.id).sort())
  })
})
