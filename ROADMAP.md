# ROADMAP

Ce qui vient, ce qui est écarté, et pourquoi. Les décisions déjà prises vivent
dans `ADR/` — ce document ne recense que ce qui reste ouvert.

---

## Prochain

### Mesurer la lecture du disque

L'index est mesuré (`echelle.bench.test.ts`, 5 000 notes) et le pari
d'ADR-0005 tient largement :

| Opération | 5 000 notes |
|---|---|
| Reconstruction complète de l'index | ~220 ms |
| Recherche plein texte | ~11 ms |
| Filtre type + statut | ~1 ms |
| Rétroliens, agrégat | < 1 ms |
| Cosinus sur 5 000 vecteurs de 768 | ~9 ms |

**Ce qui n'est pas mesuré, et ne peut pas l'être d'ici : la lecture des
fichiers.** `lister()` ouvre cinq mille fichiers par `plugin-fs`, et c'est là
que se trouve le vrai coût au démarrage — pas dans SQLite. Il faut pointer
l'application sur un coffre réel pour le savoir.

### La dérive à surveiller

Plusieurs séances de suite ont porté sur l'éditeur — encadrés, pliage,
poignées, tableaux, formatage. C'est du bon travail, mais c'est **devenir un
meilleur Obsidian**, alors que le pari du produit est que la structure soit
portée par le modèle de données. Chaque heure d'éditeur est une heure qui ne
sert pas ce pari.

Le critère pour trancher une évolution : **répond-elle à une question qu'on se
pose devant ses notes ?** « À faire maintenant » en est une. Un nouveau type de
bloc, rarement.

---

## Plus tard

### Autres vues de bloc `hub`

Le bloc `hub` rend `table`, `liste`, `compteur`, `barres`, `gantt`,
**`calendrier`**, **`kanban`** et **`chronologie`**. Ce qui reste :

| Vue | Ce qu'elle montre | Coût |
|---|---|---|
| `jauge` | Un ratio : actions terminées sur total, jalons franchis | Très faible, mais `compteur` + `barres` couvrent déjà presque tout |
| `tendance` | Un compteur dans le temps, par semaine | Moyen — exige d'agréger sur une date, pas seulement de grouper |
| `matrice` | Croiser deux champs : domaine × statut | Moyen — `agreger` ne groupe que sur un champ |
| `graphe` | Les notes et leurs liens | Élevé, et c'est ce qu'Obsidian fait déjà mieux |

Deux remarques valent plus que la liste :

- **Une vue n'a d'intérêt que si elle répond à une question qu'on se pose.**
  `graphe` est le plus impressionnant et le moins utile : on le regarde une
  fois. `calendrier` et `kanban` se consultent toutes les semaines — c'est
  pourquoi ce sont elles qui ont été faites en premier.
- **Chaque vue est une dette d'affichage.** Elles partagent la requête, pas le
  rendu. Extraire le composant comme pour le Gantt est ce qui évite que la vue
  autonome et le bloc divergent — le calendrier du bloc est pour l'instant un
  rendu distinct de celui de l'agenda, et c'est une dette à solder.

### Glisser-déposer dans le kanban

Le tableau se lit ; il ne se manipule pas. Déplacer une carte écrit dans le
coffre : il faut une cible de dépôt par colonne, l'écriture du champ, et le
cas du champ qui n'est pas une liste fermée — déposer dans une colonne
« projets/refonte » voudrait dire quoi ? À cadrer avant d'écrire.

### Schéma de réglages dans le manifeste

`Settings.vue` écrit encore à la main le bloc de chaque fonctionnalité. Le
manifeste porte le libellé, la description, la clé d'activation et les
permissions ; il lui manque le schéma de ses réglages propres (modèles, langue,
seuils). Le jour où il le portera, le `v-if` par identifiant disparaît et le
panneau se rend tout seul.

### Partage d'état entre cellules d'une note

Chaque cellule tourne dans un processus Deno neuf : une constante déclarée dans
l'une est invisible dans la suivante. `vars` couvre la configuration ; il ne
couvre pas « calculer ici, réutiliser plus bas ». Un état partagé suppose soit
un processus persistant par note, soit une sérialisation explicite entre
cellules — deux conceptions, à trancher avant d'écrire.

### Pliage des sections en mode Édition

L'aperçu plie et déplie par titre. Milkdown ne le fait pas : il faudrait un
décorateur ProseMirror par titre et un état de pliage dans la vue. Même famille
que les correctifs de `ui/milkdown/`, mais plus gros.

### Recherche sémantique

Voir « Prochain ».

### Greffons tiers

Troisième étape de l'isolation, voir plus bas.

## Écarté, et pourquoi

Ces points ont été instruits et refusés. Les rouvrir demande un fait nouveau.

| Sujet | Raison |
|---|---|
| **Excalidraw intégré** | React-only. Embarquer React dans une application Vue rendrait le projet bi-framework (ADR-0007). Les schémas s'ouvrent dans leur application native. |
| **Notifications système** | Une application fermée ne peut rien notifier, et quand elle est ouverte le résumé du jour est déjà sous les yeux. Y arriver supposerait un agent de fond permanent — un autre produit (ADR-0011). |
| **OAuth Google / Microsoft** | Un secret client ne peut pas rester secret dans une application locale, et Microsoft professionnel exige un consentement d'administrateur. L'abonnement iCal donne 90 % de la valeur pour une fraction du travail. |
| **`sqlite-vec`** | `plugin-sql` n'expose pas le chargement d'extensions ; l'utiliser imposerait d'écrire du Rust (ADR-0005). Remplacé par un cosinus en TypeScript, suffisant à l'échelle d'un coffre personnel. |
| **ffmpeg** | Le webview sait déjà décoder l'AAC. Ajouter une dépendance externe n'achetait rien (ADR-0008). |
| **Mode web** | Un navigateur ne peut ni ouvrir un document natif, ni capter le son système, ni lire le coffre. La couture est préservée, la conception n'est pas tordue pour autant (ADR-0002). |

---

## Isolation des fonctionnalités

**Étapes 1 et 2 faites.** Le code est organisé par fonctionnalité sous
`src/features/`, et le host rend un registre au lieu de citer les composants.

1. ~~**Dossiers par fonctionnalité**~~ — fait. Neuf fonctionnalités portent
   leur domaine, leurs adaptateurs et leur interface côte à côte.
2. ~~**Registre de contributions**~~ — fait. `features/types.ts` définit ce
   qu'une fonctionnalité déclare, `features/index.ts` les recense, et
   `NoteVue` rend `apportsNote(FONCTIONNALITES, contexte)`. Les règles de
   couches sont vérifiées par `architecture.test.ts`.
3. **Greffons tiers** — chargement de code externe. Demande en plus une API
   stable et versionnée, un bac à sable, et une politique de confiance. C'est
   un autre produit, et rien ne l'exige aujourd'hui.

**Les neuf fonctionnalités ont un manifeste**, y compris les trois qui
n'apportent rien à une note. Chacune déclare son libellé, sa description, sa
clé d'activation, ses permissions Tauri et ses propres messages. Le panneau de
réglages se rend à partir du registre.

Ce qui reste du chantier, et qui a de la valeur sans aller jusqu'aux greffons :

- **Schéma de réglages dans le manifeste** — voir « Plus tard ».
- **Un second type d'emplacement : le rendu d'une clôture.** Trois
  fonctionnalités se disputent le même point de contribution — `diagrams` rend
  ```mermaid, `hub` rend ```hub, `cells` rend ```ts run — et aucune ne passe
  par le registre : `Preview.vue` les cite en dur. C'est **le** cas qui mérite
  un type d'emplacement de plus, parce qu'il a trois demandeurs. Il demande sa
  propre règle : une clé d'enregistrement (le langage de la clôture), une
  interdiction de collision, et un ordre en cas d'égalité.
- **Un troisième, le cycle de vie, n'en vaut pas la peine.** La capture rapide
  possède une fenêtre et un raccourci global, enregistrés au démarrage et
  retirés à l'extinction. Elle est la seule. Inventer un type d'emplacement
  pour un unique demandeur coûte plus qu'il ne rapporte — le registre paie
  quand un emplacement a plusieurs prétendants, pas avant.

## Dettes à surveiller

- **Les gabarits Vue ne sont plus formatés.** Biome ne lit que le bloc
  `<script>`, soit la moitié du code `.vue`. Les deux règles qui attrapaient de
  vrais défauts sont reprises dans `templates.test.ts` ; le formatage, lui, n'a
  pas d'équivalent.

- **Le linteur de notes ne tourne que sur la note ouverte.** Un rapport sur
  tout le coffre — « 23 liens morts, dont 11 vers la même note disparue » —
  demanderait de relire chaque note, donc un passage de fond et son avancement.
  `liensMorts()` existe déjà pour ça.

- **Le marqueur d'un encadré reste visible en mode Édition.** L'aperçu le
  masque et colore le cadre ; Milkdown affiche `[!attention]` comme le texte
  qu'il est. Le masquer demanderait un décorateur ProseMirror — même famille
  que les correctifs de `ui/milkdown/`.
- **`preserverEncadres` est un correctif de chaîne**, appliqué à la sortie de
  l'éditeur et non dans l'arbre. Il disparaîtra le jour où remark cessera
  d'échapper un `[` en tête de citation — ou le jour où l'encadré deviendra un
  vrai nœud, ce qui coûterait son éditabilité.


- **Un `.drawio` ou `.excalidraw` ne se prévisualise pas.** Leur export SVG ou
  PNG s'affiche, lui. Convention : garder la source à côté de son export,
  afficher l'export, ouvrir la source dans son application native d'un clic.

- **Hôtes de calendrier énumérés.** Seuls Google et Outlook sont autorisés dans
  les capacités Tauri. Ouvrir le plugin HTTP à tout le web annulerait la
  protection qui empêche une dépendance compromise d'exfiltrer la clé d'API.
  Un autre fournisseur demande donc une recompilation — c'est le prix assumé.
- **Aucun test sur les adaptateurs Tauri.** `SqliteIndex` et `TauriVault` ne
  sont pas testés : ils exigent un contexte Tauri. Le domaine, lui, est couvert.
- **Pas de tests d'interface.** Seuls le domaine et les correctifs Milkdown le
  sont.
- **Transcriptions et exécutions sérialisées.** Le chemin de fichier étant figé
  pour verrouiller les arguments, deux opérations ne peuvent pas tourner en
  parallèle. Acceptable en mono-utilisateur.
