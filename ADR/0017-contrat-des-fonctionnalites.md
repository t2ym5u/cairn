# 0017. Un contrat pour les fonctionnalités, pas de greffons tiers

- **Statut** : accepté
- **Date** : 2026-10-30
- **Portée** : personal-hub

## Contexte

ADR-0013 a rangé ce qui est désactivable sous `features/<id>/`, chaque dossier
avec un manifeste, et a fait du découpage une règle testée. La question est
revenue sous une autre forme : **faut-il professionnaliser ce découpage en un
vrai système de greffons, et sortir les greffons dans un autre dépôt ?**

L'état des lieux, mesuré avant travaux, répond à moitié :

- **Le registre ne couvrait pas tout.** Trois fonctionnalités y figuraient
  sans rien y apporter — diagrammes, blocs `hub`, capture rapide — parce
  qu'aucun emplacement n'avait leur forme. `Preview.vue` nommait en dur
  `HubBlock`, `MermaidBlock` et `CodeCell`, `domain/render.ts` analysait les
  blocs `hub` et les cellules, `App.vue` posait lui-même le raccourci global.
- **`Settings.vue` écrivait à la main** le bloc de sept fonctionnalités, avec
  un `v-if="f.id === …"` chacune. La recherche sémantique y avait même deux
  cases à cocher : celle du registre et une copie plus bas.
- **Le contrat n'existait pas.** 91 fichiers de fonctionnalités importaient
  le noyau par une vingtaine de chemins. Et la règle « aucune fonctionnalité
  n'en importe une autre » cherchait `features/` dans le chemin d'import :
  elle ne voyait pas `'../../hub/domain/hub'`. L'export et les cellules
  puisaient dans `hub` depuis des mois, tous deux pour l'analyseur de
  critères.

Un dépôt séparé ne se justifie que pour des greffons écrits par d'autres. Il
coûte alors trois choses qu'ADR-0013 avait déjà nommées :
- une API versionnée qu'on s'interdit de casser ;
- un chargement à l'exécution ;
- une **isolation**. Un script dans la vue web de Tauri a les droits de
  l'application sur les fichiers et le shell. Obsidian règle la question par
  la confiance, sans aucune isolation.

Pour un seul utilisateur, c'est deux dépôts et une matrice de compatibilité
à tenir, et les tests d'architecture et de traduction ne verraient plus les
greffons.

## Options envisagées

| Option | Avantages | Inconvénients |
|---|---|---|
| Greffons dans un second dépôt | Prêt pour des tiers | API à figer, chargement et isolation à écrire ; les tests ne voient plus les greffons ; rien ne l'exige |
| Ne rien changer | Rien à faire | Trois fonctionnalités hors registre, réglages écrits à la main, contrat implicite et mal surveillé |
| **Compléter le registre et écrire le contrat, dans ce dépôt** | Tout reste testé ensemble ; l'extraction future devient mécanique | Quatre types d'emplacement de plus à connaître |

## Décision

**Pas de greffons tiers, pas de second dépôt. Le registre est complété, et le
contrat entre le noyau et les fonctionnalités devient un fichier.**

### Quatre emplacements de plus dans le manifeste

| Emplacement | Ce qu'il porte | Qui s'en sert |
|---|---|---|
| `fence` | un bloc de code réclamé par son en-tête : `claims`, `parse`, le composant, et `toPaper` pour l'export | `hub`, `cells`, `diagrams` |
| `window` | ce que tient la fenêtre : `apply(contexte)` rappelé quand le réglage d'activation ou une de ses `keys` change | `quick-capture` |
| `settings` | des champs déclarés — `toggle`, `number`, `text`, `choice`, `note` — et `custom` pour une liste à lignes | neuf fonctionnalités |
| `commands` | des commandes pour la palette (`>` ou ⇧⌘P), avec un petit jeu de verbes du host | `journal`, `formatting` |

**Le noyau ne nomme plus aucune fonctionnalité dans ces chemins-là.**
- `splitRender` reçoit les analyseurs des fonctionnalités allumées. Un bloc
  que personne ne réclame reste du Markdown, donc s'affiche comme du code :
  c'est ce que doit montrer une fonctionnalité éteinte, et ce que montre
  Obsidian.
- L'export reçoit les `toPaper` du host et ne sait plus ce qu'est `hub`.
- La palette génère aussi une commande « Activer / Désactiver » par
  fonctionnalité qui a un réglage d'activation.

**L'analyseur de critères rejoint le noyau** (`domain/criterion.ts`). Le
`Criterion` est le type de l'index (ADR-0006), et un bloc `hub` n'est qu'un
des endroits où l'on en écrit un.

### Le contrat : `features/api.ts` et `features/ui-api.ts`

Une fonctionnalité importe depuis son dossier, depuis des paquets, et depuis
ces deux fichiers, rien d'autre. `api.ts` est pur : types et fonctions, sans
Vue. `ui-api.ts` porte les composables et les composants partagés, et le
`domain/` d'une fonctionnalité n'y a pas accès.

Les exports sont **nommés un par un**, jamais `export *`. La surface se lit
dans le fichier, et l'agrandir est une décision visible dans un diff. Elle a
été relevée et non supposée : un script a réécrit les imports des 100
fichiers, et la liste est exactement ce qu'ils utilisaient.

`architecture.test.ts` tient la règle, et l'exception déjà déclarée demeure :
la transcription réutilise la conversion audio. Le test vérifie aussi :
- qu'`api.ts` ne touche à rien de Vue ;
- que le domaine d'une fonctionnalité n'importe pas `ui-api.ts` ;
- que chaque dossier de `features/` est enregistré, et réciproquement.

## Conséquences

Acquis :
- une fonctionnalité apporte ses blocs, ses réglages, ses commandes et ce que
  tient la fenêtre sans que le host change ;
- le jour où des greffons viendraient d'ailleurs, `api.ts` est l'API à
  versionner telle qu'elle est. L'extraire dans un paquet
  `packages/plugin-api` du même dépôt, avec un champ `apiVersion` dans le
  manifeste, serait mécanique ;
- deux dépendances cachées entre fonctionnalités ont disparu, et ne peuvent
  plus revenir sans faire tomber un test.

Coûts et limites assumés :
- **quatre types d'emplacement de plus** à connaître ;
- **le noyau importe encore des fonctionnalités dans l'autre sens** :
  - les adaptateurs composent les ports, ce qui est leur rôle ;
  - `domain/settings.ts` lit les valeurs par défaut de `formatting` et
    `review` ;
  - `ports/` cite des types du journal et de la diarisation ;
  - `NoteView` cite les diagnostics de `formatting`.

  Le contrat est à sens unique, et l'autre sens reste à assainir.
- **les libellés des réglages** pointent encore vers des clés du catalogue du
  noyau (`settings.whisperModel`…). Un greffon tiers devrait porter les
  siennes ;
- **les commandes ont peu de verbes** : ouvrir une vue, changer un réglage,
  réécrire une note, annuler, prévenir. Exporter ou lancer l'enregistrement
  depuis la palette demanderait un verbe de plus chacun, à ajouter quand le
  besoin se présentera ;
- **toujours aucun chargement à l'exécution, aucune isolation.** Si des tiers
  apparaissent un jour, cela se ferait :
  - dans un Web Worker qui ne parle à Cairn que par messages, et jamais
    dans la vue web elle-même ;
  - avec les fichiers chargés depuis le coffre ;
  - avec un modèle de départ dans un dépôt à part.

  Rien ne l'exige aujourd'hui.

## Alternatives écartées

- **Un second dépôt dès maintenant.** Voir le tableau : on paie l'API, le
  chargement et l'isolation, pour un seul utilisateur.
- **`export *` depuis les modules du noyau.** Plus court, mais le contrat
  deviendrait « tout », ce qui revient à ne pas en avoir.
