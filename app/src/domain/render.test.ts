import { describe, expect, it } from 'vitest'
import { decouperRendu, insererSortie, resolveAsset } from './render'

const cloture = (info: string, corps: string) => '```' + info + '\n' + corps + '\n```'

describe('decouperRendu', () => {
  it('laisse les clôtures ordinaires au rendu Markdown', () => {
    const s = decouperRendu(cloture('ts', 'const a = 1'))
    expect(s).toHaveLength(1)
    expect(s[0].genre).toBe('markdown')
  })

  it('extrait un bloc hub et une cellule exécutable', () => {
    const content = [
      'Avant',
      cloture('hub', 'types: [action]'),
      cloture('ts run', 'console.log(1)'),
      'Après',
    ].join('\n\n')
    expect(decouperRendu(content).map((s) => s.genre)).toEqual([
      'markdown',
      'hub',
      'cellule',
      'markdown',
    ])
  })

  it('reconnaît js comme javascript', () => {
    const [s] = decouperRendu(cloture('js run', 'x'))
    expect(s.genre === 'cellule' && s.cell.langage).toBe('javascript')
  })

  it('analyse les requêtes déclarées en tête de cellule', () => {
    const corps =
      '/* hub\nouvertes: {types: [action], statuts: [a-faire]}\n*/\nconsole.log(1)'
    const [s] = decouperRendu(cloture('ts run', corps))
    expect(s.genre === 'cellule' && s.cell.requetes).toMatchObject({
      ouvertes: { types: ['action'], statuts: ['a-faire'] },
    })
  })

  it('signale une requête de cellule invalide sans casser le rendu', () => {
    const corps = '/* hub\nmauvaise: {types: [tache]}\n*/\nx'
    const [s] = decouperRendu(cloture('ts run', corps))
    expect(s.genre).toBe('erreur')
  })
})

describe('insererSortie', () => {
  const cell = cloture('ts run', 'console.log(1)')

  it('insère la sortie juste après la cellule', () => {
    const r = insererSortie(cell, cell.length, '1')
    expect(r).toContain('```sortie\n1\n```')
    expect(r.indexOf('```sortie')).toBeGreaterThan(r.indexOf('console.log'))
  })

  it("remplace une sortie précédente au lieu de l'empiler", () => {
    const avec = insererSortie(cell, cell.length, 'ancien')
    const after = insererSortie(avec, cell.length, 'nouveau')
    expect(after).toContain('nouveau')
    expect(after).not.toContain('ancien')
    expect(after.match(/```sortie/g)).toHaveLength(1)
  })

  it('préserve le contenu qui suit', () => {
    const content = `${cell}\n\nTexte après.`
    const r = insererSortie(content, cell.length, 'ok')
    expect(r).toContain('Texte après.')
  })
})

describe('images relatives', () => {
  const html = (md: string, base?: string) => {
    const [s] = decouperRendu(md, base)
    return s.genre === 'markdown' ? s.html : ''
  }

  it('préfixe un chemin relatif par la base du coffre', () => {
    expect(html('![a](images/a.png)', 'asset://localhost/coffre')).toContain(
      'src="asset://localhost/coffre/images/a.png"',
    )
  })

  it('laisse intactes les URL absolues et les données embarquées', () => {
    const base = 'asset://localhost/coffre'
    expect(html('![a](https://exemple.fr/a.png)', base)).toContain(
      'https://exemple.fr/a.png',
    )
    expect(html('![a](data:image/png;base64,AAA)', base)).toContain('data:image/png')
  })

  it('ne touche à rien sans base', () => {
    expect(html('![a](images/a.png)')).toContain('src="images/a.png"')
  })

  it('normalise les barres obliques superflues', () => {
    expect(html('![a](./images/a.png)', 'asset://localhost/coffre/')).toContain(
      'src="asset://localhost/coffre/images/a.png"',
    )
  })
})

describe('clôtures mermaid', () => {
  it('extrait un diagramme comme segment dédié', () => {
    const s = decouperRendu(cloture('mermaid', 'flowchart LR\n  A --> B'))
    expect(s).toHaveLength(1)
    expect(s[0].genre).toBe('mermaid')
    expect(s[0].genre === 'mermaid' && s[0].source).toContain('flowchart LR')
  })

  it("reconnaît la casse de l'information de clôture", () => {
    expect(decouperRendu(cloture('Mermaid', 'graph TD'))[0].genre).toBe('mermaid')
  })

  it("n'avale pas une clôture voisine", () => {
    const content = [cloture('mermaid', 'graph TD'), 'Texte.', cloture('js', 'x')].join(
      '\n\n',
    )
    expect(decouperRendu(content).map((s) => s.genre)).toEqual(['mermaid', 'markdown'])
  })
})

describe('resolveAsset', () => {
  it('préfixe un chemin relatif par la base du coffre', () => {
    expect(resolveAsset('_fichiers/a.png', 'asset://x/coffre')).toBe(
      'asset://x/coffre/_fichiers/a.png',
    )
    expect(resolveAsset('./_fichiers/a.png', 'asset://x/coffre/')).toBe(
      'asset://x/coffre/_fichiers/a.png',
    )
  })

  it('laisse intactes les URL absolues et les données embarquées', () => {
    for (const src of ['https://x/a.png', '//x/a.png', 'data:image/png;base64,AA']) {
      expect(resolveAsset(src, 'asset://x/coffre')).toBe(src)
    }
  })

  it("sans base, ne touche à rien — l'adaptateur factice n'en a pas", () => {
    expect(resolveAsset('_fichiers/a.png')).toBe('_fichiers/a.png')
  })
})

describe('les cases à cocher', () => {
  const html = (md: string) =>
    decouperRendu(md)
      .filter((s): s is { genre: 'markdown'; html: string } => s.genre === 'markdown')
      .map((s) => s.html)
      .join('')

  it('rend une vraie case, pas des crochets', () => {
    const out = html('- [ ] écrire\n- [x] relire')
    expect(out).toContain('type="checkbox"')
    expect(out).not.toContain('[ ]')
    expect(out).not.toContain('[x]')
  })

  it('porte la ligne source de chaque tâche', () => {
    const out = html('du texte\n\n- [ ] une\n- [ ] deux')
    expect(out).toContain('data-ligne="2"')
    expect(out).toContain('data-ligne="3"')
  })

  it('reporte l’état coché', () => {
    expect(html('- [x] fait')).toContain('checked')
    expect(html('- [ ] à faire')).not.toContain('checked')
  })

  it('laisse le texte de la tâche intact', () => {
    expect(html('- [ ] relire le **contrat**')).toContain('<strong>contrat</strong>')
  })

  it('ne touche pas à une liste ordinaire', () => {
    expect(html('- une liste')).not.toContain('type="checkbox"')
  })
})

describe('le <br> écrit par l’éditeur par blocs', () => {
  const html = (md: string) =>
    decouperRendu(md)
      .filter((s): s is { genre: 'markdown'; html: string } => s.genre === 'markdown')
      .map((s) => s.html)
      .join('')

  it('devient un vrai saut de ligne, et non du texte', () => {
    const out = html('une ligne\n\n<br />\n\nune autre')
    expect(out).toContain('<br>')
    expect(out).not.toContain('&lt;br')
  })

  it('accepte les deux écritures', () => {
    expect(html('a<br>b')).toContain('<br>')
    expect(html('a<br />b')).toContain('<br>')
  })

  /** La porte reste fermée pour tout le reste. */
  it('n’ouvre pas le HTML pour autant', () => {
    const out = html('<script>alert(1)</script>\n\n<b>gras ?</b>')
    expect(out).not.toContain('<script')
    expect(out).not.toContain('<b>')
    expect(out).toContain('&lt;')
  })
})

describe('les encadrés', () => {
  const html = (md: string) =>
    decouperRendu(md)
      .filter((s): s is { genre: 'markdown'; html: string } => s.genre === 'markdown')
      .map((s) => s.html)
      .join('')

  it('marque la citation et retire le marqueur du texte', () => {
    const out = html('> [!note]\n> Attention au fuseau.')
    expect(out).toContain('class="encadre encadre-note"')
    expect(out).toContain('Attention au fuseau.')
    expect(out).not.toContain('[!note]')
  })

  it('accepte les types, quelle que soit la casse', () => {
    expect(html('> [!WARNING]\n> x')).toContain('encadre-warning')
    expect(html('> [!tip]\n> x')).toContain('encadre-tip')
  })

  /** Un type inconnu garde le style générique : la note appartient à l'utilisateur. */
  it('ne jette pas un type qu’il ne connaît pas', () => {
    const out = html('> [!bidule]\n> x')
    expect(out).toContain('encadre encadre-bidule')
  })

  it('laisse une citation ordinaire intacte', () => {
    const out = html('> une citation')
    expect(out).toContain('<blockquote>')
    expect(out).not.toContain('encadre')
  })
})
