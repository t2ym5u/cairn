/**
 * A vault that shows everything working.
 *
 * Deliberately **not** the seed. `seedFiles()` refuses to fabricate projects
 * or actions, because inventing data in someone's vault corrupts the very
 * indicators this application exists to make trustworthy. A demo vault has the
 * opposite job: every view needs something to show, so everything is invented
 * — and it says so, loudly, in a note at its root.
 *
 * Dates are **relative to now**, so the dashboard is meaningful whenever the
 * vault is created: something overdue, something due today, a project that has
 * been asleep for months. A demo with fixed dates stops demonstrating anything
 * a month after it was written.
 */
import type { Locale } from './i18n'

export interface DemoFile {
  path: string
  content: string
}

/** Calendar day shifted by `n`, as the vault writes dates. */
function jour(now: Date, n: number): string {
  const d = new Date(now.getTime())
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`
}

interface Texts {
  avertissement: string
  corpsAvertissement: string
  projets: [string, string][]
  actions: [string, string][]
  reunions: [string, string][]
  decisions: [string, string][]
  personnes: string[]
  notes: [string, string][]
  capture: string
  jalons: string[]
}

const FR: Texts = {
  avertissement: 'Coffre de démonstration',
  corpsAvertissement: `**Tout ce que contient ce coffre est inventé.** Projets, actions,
réunions, décisions, personnes : rien de tout cela n'a eu lieu.

Il existe pour que chaque vue ait quelque chose à montrer — le tableau de bord,
l'agenda, le Gantt, la revue, le kanban, l'entretien. Ouvre-les dans le panneau
latéral.

Quelques choses y sont **volontairement en désordre**, pour que les indicateurs
ne soient pas tous au vert : des actions en retard, d'autres sans échéance, une
note rattachée à rien, une capture qui traîne dans l'inbox, un projet qui dort
depuis des mois, et un de plus que la limite recommandée.

N'y range pas tes vraies notes : crée un second coffre pour ça.`,
  projets: [
    [
      'Refonte du socle',
      "Remplacer la couche d'accès aux données, qui bloque tout le reste.",
    ],
    [
      'Passerelle de paiement',
      'Intégrer le nouveau prestataire avant la fin du trimestre.',
    ],
    ['Audit de sécurité', 'Revue annuelle, imposée par le contrat cadre.'],
    ['Migration des comptes', 'Démarré il y a longtemps, plus personne ne le pousse.'],
    ['Documentation interne', 'Terminé le trimestre dernier.'],
    ['Veille technologique', 'Fil continu, sans fin prévue.'],
    ["Reprise de l'historique", 'Rejouer les données des trois dernières années.'],
  ],
  actions: [
    ['Relancer le prestataire sur le contrat', ''],
    ['Préparer la revue de sécurité', ''],
    ['Chiffrer la reprise de données', ''],
    ["Valider le périmètre avec l'équipe", ''],
    ['Rédiger la note de cadrage', ''],
    ['Commander les accès de test', ''],
    ['Relire la politique de rétention', ''],
    ['Faire le point hebdomadaire', ''],
    ['Trier les retours de la recette', ''],
    ['Archiver les anciens environnements', ''],
  ],
  reunions: [
    ['Point hebdomadaire', 'Tour de table, arbitrages, et ce qui bloque.'],
    ['Cadrage de la passerelle', 'Périmètre, délais, et qui fait quoi.'],
    ['Revue de sécurité', "Présentation des écarts relevés par l'audit."],
  ],
  decisions: [
    [
      'Reporter la migration des comptes',
      "Le prestataire n'est pas prêt, et la fenêtre de bascule est trop courte.",
    ],
    [
      'Garder deux environnements de recette',
      'Un seul environnement obligeait à sérialiser les campagnes.',
    ],
  ],
  personnes: ['Marie Dupont', 'Paul Arnaud', 'Claire Besson'],
  notes: [
    ['Idées pour la refonte', 'Quelques pistes, pas encore triées.'],
    [
      'Lecture — architecture hexagonale',
      'Notes de lecture. Rattachée à rien, volontairement.',
    ],
  ],
  capture: 'Regarder si le prestataire propose un bac à sable — noté à la volée.',
  jalons: ['Cadrage validé', 'Première livraison', 'Recette terminée'],
}

const EN: Texts = {
  avertissement: 'Demonstration vault',
  corpsAvertissement: `**Everything in this vault is invented.** Projects, actions,
meetings, decisions, people: none of it happened.

It exists so every view has something to show — the dashboard, the agenda, the
Gantt, the review, the kanban, housekeeping. Open them from the sidebar.

A few things are **deliberately untidy**, so the indicators are not all green:
overdue actions, actions with no due date, a note attached to nothing, a capture
left sitting in the inbox, a project asleep for months, and one project more
than the recommended limit.

Do not put your real notes here: create a second vault for that.`,
  projets: [
    ['Core rewrite', 'Replace the data layer, which is blocking everything else.'],
    ['Payment gateway', 'Integrate the new provider before the quarter ends.'],
    ['Security audit', 'Annual review, required by the framework contract.'],
    ['Account migration', 'Started long ago, nobody pushes it any more.'],
    ['Internal documentation', 'Finished last quarter.'],
    ['Technology watch', 'A continuous thread, with no planned end.'],
    ['History backfill', 'Replay the last three years of data.'],
  ],
  actions: [
    ['Chase the provider about the contract', ''],
    ['Prepare the security review', ''],
    ['Estimate the data migration', ''],
    ['Confirm the scope with the team', ''],
    ['Write the framing note', ''],
    ['Order the test credentials', ''],
    ['Re-read the retention policy', ''],
    ['Run the weekly check-in', ''],
    ['Sort the acceptance feedback', ''],
    ['Archive the old environments', ''],
  ],
  reunions: [
    ['Weekly check-in', 'Round table, decisions, and what is blocked.'],
    ['Gateway framing', 'Scope, deadlines, and who does what.'],
    ['Security review', 'Walkthrough of the gaps the audit found.'],
  ],
  decisions: [
    [
      'Postpone the account migration',
      'The provider is not ready, and the switchover window is too short.',
    ],
    [
      'Keep two acceptance environments',
      'A single environment forced campaigns to run one after another.',
    ],
  ],
  personnes: ['Marie Dupont', 'Paul Arnaud', 'Claire Besson'],
  notes: [
    ['Ideas for the rewrite', 'A few leads, not sorted yet.'],
    [
      'Reading — hexagonal architecture',
      'Reading notes. Attached to nothing, on purpose.',
    ],
  ],
  capture: 'Check whether the provider offers a sandbox — jotted down on the fly.',
  jalons: ['Scope agreed', 'First delivery', 'Acceptance done'],
}

/** Transliterates a title into a file identifier, as `creation.ts` does. */
const slug = (titre: string): string =>
  titre
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase()

/**
 * Writes one note.
 *
 * A value starting with a newline is a YAML block — the milestone list — and
 * must not get a space after the colon, or the line ends in trailing
 * whitespace the parser tolerates but a diff does not.
 */
const front = (champs: Record<string, string | undefined>, corps: string): string => {
  const rows = Object.entries(champs)
    .filter(([, v]) => v !== undefined && v !== '')
    .map(([k, v]) => `${k}:${(v as string).startsWith('\n') ? v : ` ${v}`}`)
  return `---\n${rows.join('\n')}\n---\n${corps}\n`
}

/**
 * Builds the whole demo vault.
 *
 * The untidiness is the design: an overdue action, one with no due date, one
 * waiting on someone, an orphan note, a stale capture, a sleeping project and
 * a sixth active project. A demo where every indicator is green demonstrates
 * nothing — least of all a product whose job is to show scatter.
 */
export function demoVault(now = new Date(), locale: Locale = 'fr'): DemoFile[] {
  const t = locale === 'en' ? EN : FR
  const j = (n: number) => jour(now, n)
  const out: DemoFile[] = []

  const ajouter = (
    chemin: string,
    champs: Record<string, string | undefined>,
    corps: string,
  ) => out.push({ path: chemin, content: front(champs, corps) })

  /* ------------------------------------------------------------ avertissement */
  ajouter(
    'LISEZ-MOI.md',
    {
      type: 'note',
      titre: t.avertissement,
      tags: '[demonstration]',
      cree: j(0),
      modifie: j(0),
    },
    t.corpsAvertissement,
  )

  /* ----------------------------------------------------------------- personnes */
  for (const nom of t.personnes) {
    ajouter(
      `personnes/${slug(nom)}.md`,
      { type: 'personne', titre: nom, cree: j(-200), modifie: j(-30) },
      '',
    )
  }

  /* ------------------------------------------------------------------ projets */
  const [refonte, passerelle, audit, migration, doc, veille, historique] = t.projets
  const projectId = (p: [string, string]) => `projets/${slug(p[0])}.md`

  const jalons = (dates: number[]) =>
    t.jalons
      .map(
        (titre, i) =>
          `  - titre: ${titre}\n    echeance: ${j(dates[i])}\n    atteint: ${i === 0}`,
      )
      .join('\n')

  ajouter(
    projectId(refonte),
    {
      type: 'projet',
      titre: refonte[0],
      statut: 'actif',
      domaine: 'interne',
      debut: j(-45),
      echeance: j(40),
      tags: '[dev, socle]',
      jalons: `\n${jalons([-20, 15, 38])}`,
      cree: j(-60),
      modifie: j(-2),
    },
    refonte[1],
  )
  ajouter(
    projectId(passerelle),
    {
      type: 'projet',
      titre: passerelle[0],
      statut: 'actif',
      domaine: 'client-acme',
      debut: j(-10),
      echeance: j(60),
      tags: '[paiement]',
      cree: j(-15),
      modifie: j(-1),
    },
    passerelle[1],
  )
  ajouter(
    projectId(audit),
    {
      type: 'projet',
      titre: audit[0],
      statut: 'actif',
      domaine: 'interne',
      debut: j(-5),
      echeance: j(25),
      cree: j(-20),
      modifie: j(-3),
    },
    audit[1],
  )
  // Celui-ci dort : actif sur le papier, sans activité depuis des mois.
  ajouter(
    projectId(migration),
    {
      type: 'projet',
      titre: migration[0],
      statut: 'actif',
      domaine: 'client-acme',
      debut: j(-240),
      echeance: j(-30),
      cree: j(-260),
      modifie: j(-120),
    },
    migration[1],
  )
  // Terminé et ancien : candidat à l'archivage.
  ajouter(
    projectId(doc),
    {
      type: 'projet',
      titre: doc[0],
      statut: 'termine',
      domaine: 'interne',
      debut: j(-400),
      echeance: j(-250),
      cree: j(-400),
      modifie: j(-240),
    },
    doc[1],
  )
  ajouter(
    projectId(veille),
    {
      type: 'projet',
      titre: veille[0],
      statut: 'actif',
      domaine: 'dev',
      tags: '[veille]',
      cree: j(-300),
      modifie: j(-8),
    },
    veille[1],
  )
  // Le sixième actif : un de plus que la limite recommandée, exprès.
  ajouter(
    projectId(historique),
    {
      type: 'projet',
      titre: historique[0],
      statut: 'actif',
      domaine: 'client-acme',
      debut: j(-30),
      echeance: j(90),
      cree: j(-35),
      modifie: j(-4),
    },
    historique[1],
  )

  /* ------------------------------------------------------------------ actions */
  const a = t.actions
  const action = (i: number, champs: Record<string, string | undefined>, corps = '') =>
    ajouter(
      `actions/${slug(a[i][0])}.md`,
      { type: 'action', titre: a[i][0], origine: 'manuel', ...champs },
      corps,
    )

  // En retard.
  action(0, {
    statut: 'a-faire',
    projet: projectId(passerelle),
    echeance: j(-4),
    cree: j(-30),
    modifie: j(-4),
  })
  // Aujourd'hui.
  action(1, {
    statut: 'en-cours',
    projet: projectId(audit),
    echeance: j(0),
    cree: j(-12),
    modifie: j(0),
  })
  // Cette semaine.
  action(2, {
    statut: 'a-faire',
    projet: projectId(refonte),
    echeance: j(3),
    cree: j(-9),
    modifie: j(-1),
  })
  // En attente de quelqu'un.
  action(3, {
    statut: 'en-attente',
    attendDe: t.personnes[0],
    projet: projectId(passerelle),
    echeance: j(7),
    cree: j(-18),
    modifie: j(-11),
  })
  action(4, {
    statut: 'en-attente',
    attendDe: t.personnes[0],
    projet: projectId(refonte),
    cree: j(-25),
    modifie: j(-6),
  })
  action(5, {
    statut: 'en-attente',
    attendDe: t.personnes[1],
    projet: projectId(audit),
    echeance: j(12),
    cree: j(-14),
    modifie: j(-5),
  })
  // Sans échéance : le signal d'éparpillement.
  action(6, {
    statut: 'a-faire',
    projet: projectId(refonte),
    cree: j(-40),
    modifie: j(-20),
  })
  // Récurrente : la régler la repose à la semaine suivante.
  action(7, {
    statut: 'a-faire',
    projet: projectId(refonte),
    echeance: j(2),
    recurrence: 'hebdomadaire',
    cree: j(-90),
    modifie: j(-5),
  })
  // Faites, pour que l'avancement ne soit pas nul.
  action(8, {
    statut: 'fait',
    projet: projectId(refonte),
    echeance: j(-8),
    cree: j(-35),
    modifie: j(-8),
  })
  action(9, {
    statut: 'fait',
    projet: projectId(doc),
    echeance: j(-260),
    cree: j(-300),
    modifie: j(-255),
  })

  /* ----------------------------------------------------------------- réunions */
  const [hebdo, cadrage, revue] = t.reunions
  const meetingId = (r: [string, string]) => `reunions/${slug(r[0])}.md`

  ajouter(
    meetingId(hebdo),
    {
      type: 'reunion',
      titre: hebdo[0],
      // Aujourd'hui : c'est ce qui allume le signal « réunions du jour ».
      date: j(0),
      participants: `[personnes/${slug(t.personnes[0])}.md, personnes/${slug(t.personnes[1])}.md]`,
      projets: `[${projectId(refonte)}]`,
      recurrence: 'hebdomadaire',
      cree: j(-90),
      modifie: j(0),
    },
    hebdo[1],
  )
  ajouter(
    meetingId(cadrage),
    {
      type: 'reunion',
      titre: cadrage[0],
      date: j(-12),
      participants: `[personnes/${slug(t.personnes[0])}.md]`,
      projets: `[${projectId(passerelle)}]`,
      cree: j(-12),
      modifie: j(-12),
    },
    cadrage[1],
  )
  // Aucune action n'en est née : le bandeau le dira.
  ajouter(
    meetingId(revue),
    {
      type: 'reunion',
      titre: revue[0],
      date: j(-20),
      participants: `[personnes/${slug(t.personnes[2])}.md]`,
      cree: j(-20),
      modifie: j(-20),
    },
    revue[1],
  )

  /* ---------------------------------------------------------------- décisions */
  const [d1, d2] = t.decisions
  ajouter(
    `decisions/${slug(d1[0])}.md`,
    {
      type: 'decision',
      titre: d1[0],
      // Antérieure au sommeil du projet : c'est elle qui l'a endormi.
      date: j(-150),
      projet: projectId(migration),
      choix: d1[0],
      cree: j(-150),
      modifie: j(-150),
    },
    `## Contexte\n\n${d1[1]}\n`,
  )
  // Sans conséquences écrites : le bandeau le signalera.
  ajouter(
    `decisions/${slug(d2[0])}.md`,
    {
      type: 'decision',
      titre: d2[0],
      date: j(-12),
      projet: projectId(passerelle),
      reunion: meetingId(cadrage),
      choix: d2[0],
      cree: j(-12),
      modifie: j(-12),
    },
    `## Contexte\n\n${d2[1]}\n`,
  )

  /* -------------------------------------------------------------------- notes */
  ajouter(
    `notes/${slug(t.notes[0][0])}.md`,
    {
      type: 'note',
      titre: t.notes[0][0],
      projet: projectId(refonte),
      tags: '[dev]',
      cree: j(-22),
      modifie: j(-7),
    },
    `${t.notes[0][1]}\n\n- [ ] ${a[2][0]}\n- [x] ${a[8][0]}\n`,
  )
  // Orpheline, volontairement.
  ajouter(
    `notes/${slug(t.notes[1][0])}.md`,
    {
      type: 'note',
      titre: t.notes[1][0],
      tags: '[veille]',
      cree: j(-55),
      modifie: j(-55),
    },
    t.notes[1][1],
  )
  // Une capture qui traîne : le signal de l'inbox s'aggrave avec les jours.
  ajouter(
    'inbox/capture.md',
    {
      type: 'note',
      titre: t.capture.slice(0, 40),
      tags: '[capture]',
      cree: j(-9),
      modifie: j(-9),
    },
    t.capture,
  )

  return out
}
