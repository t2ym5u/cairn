# Cairn

Application de bureau **locale et mono-utilisateur** pour suivre mes projets, mes
actions, mes réunions et mes notes — et en sortir des indicateurs.

Le produit s'appelle **Cairn**, comme son dossier et son dépôt depuis le
2026-12-30 (auparavant `personal-hub/` dans `applications_by_claude`).

La clé du Trousseau reste `personal-hub` : la renommer obligerait à recréer
l'entrée existante.

## Problème à résoudre

Obsidian est devenu un fourre-tout. Le diagnostic n'est pas une mauvaise
utilisation : Obsidian est délibérément non-opinionné, il fournit des fichiers
Markdown et des liens, et attend que l'utilisateur apporte la structure. Les
méthodes qu'on empile par-dessus (PARA, Zettelkasten, LYT) s'effondrent avec le
temps parce que rien ne les fait respecter.

La demande d'indicateurs le prouve : on ne calcule pas un avancement à partir de
texte libre. Il faut des **entités typées avec des champs obligatoires**.

**Le parti pris du produit : la structure est portée par le modèle de données,
pas par la discipline de l'utilisateur.**

## Périmètre

Dans le périmètre :
- Lister et suivre mes actions
- Comptes rendus de réunion, avec enregistrement et transcription
- Organiser mes notes, les lier et naviguer entre elles
- Indicateurs : avancement des sujets, listes, tris
- Exécuter du TypeScript et du JavaScript depuis une note
- Ouvrir un document externe dans son application native (Preview, Excel, ...)

Les deux derniers viennent d'un essai antérieur sous Jupyter Notebook. Jupyter
frottait parce qu'il est *code-first*, les notes y étant un sous-produit, alors
que le besoin est *notes-first*. Et Jupyter n'a aucune notion de projet, d'action
ou de décision, donc aucun indicateur possible.

Hors périmètre, définitivement :
- Tout ce qui est multi-utilisateur, collaboratif, partagé
- SSO, droits fins, multi-tenance, haute disponibilité
- Toute infrastructure serveur

## Contraintes

- **100 % local.** Pas de serveur, pas de compte, pas de synchronisation cloud.
- **Application lourde, en Tauri**, plutôt qu'une application navigateur.
- macOS sur Apple Silicon comme cible principale.
- Un seul utilisateur, aucune authentification.

Exception admise par l'utilisateur : un service externe de transcription *si
nécessaire*. Voir « Transcription » — en pratique, ça ne devrait pas l'être.

## Décision structurante : le coffre reste du Markdown

La vérité est un dossier de fichiers **Markdown avec frontmatter YAML**, versionné
en Git. SQLite ne sert que d'index reconstructible.

Pourquoi c'est la bonne base :
- Obsidian continue d'ouvrir le coffre. Pas de migration, pas de verrouillage.
- Si l'application est abandonnée, les notes survivent intactes.
- Le frontmatter suffit à porter des entités typées.
- L'index peut être reconstruit à tout moment depuis les fichiers.

Ce que l'application apporte par-dessus, et qu'Obsidian ne fait pas : le **schéma
imposé** à la saisie, la capture audio, et les vues calculées.

## Modèle de données

Entités typées, chacune un fichier Markdown avec un frontmatter contraint.

| Entité | Champs structurants |
|---|---|
| `Projet` | statut (actif, en pause, terminé, abandonné), échéance, jalons |
| `Action` | projet, statut, échéance, origine (réunion, note, manuel) |
| `Réunion` | date, participants, projets, audio, transcription, compte rendu |
| `Décision` | date, projet, contexte, choix retenu, conséquences |
| `Note` | libre, rattachable à un projet |
| `Personne` | participants des réunions |

`Décision` reprend volontairement la structure des ADR utilisés ailleurs dans ce
dépôt : contexte, options, choix, conséquences.

## Stack envisagée

| Couche | Choix | Licence |
|---|---|---|
| Application | Tauri v2 (backend Rust, front webview) | MIT / Apache 2.0 |
| Front | Vue 3 + TypeScript + Vite, Tailwind v4 | MIT |
| Éditeur Markdown | CodeMirror 6 — c'est ce qu'utilise Obsidian | MIT |
| Index et requêtes | SQLite, reconstructible depuis le coffre | domaine public |
| Recherche plein texte | SQLite FTS5 | domaine public |
| Recherche sémantique | embeddings Ollama + cosinus en TS — voir ci-dessous | — |
| Audio micro | `getUserMedia` + `MediaRecorder`, API web standard | — |
| Audio système | BlackHole, capté via `getUserMedia` comme un micro | MIT |
| Transcription | whisper.cpp en **sidecar**, accéléré Metal | MIT |
| Diarisation | sherpa-onnx — optionnelle, modèles à télécharger | Apache 2.0 |
| Exécution de code | Deno en sidecar Tauri, permissions refusées par défaut | MIT |
| Ouverture de documents | plugin `opener` de Tauri v2, `openPath()` | MIT / Apache 2.0 |
| Extraction actions/décisions | Ollama **et** API Claude, derrière un port | MIT / service |

Note : `context.md` conclut à la JVM et déconseille Rust. Cette conclusion portait
sur les plateformes d'entreprise et leurs plugins, pas sur une application de
bureau. Tauri est le bon choix ici.

## Recherche sémantique sans extension SQLite

`sqlite-vec` est une extension SQLite, et `plugin-sql` n'expose pas le chargement
d'extensions : l'utiliser imposerait de modifier le plugin en Rust, ce qu'ADR-0005
exclut.

Solution retenue, à l'échelle d'un coffre personnel : les embeddings sont calculés
par Ollama, stockés en BLOB dans SQLite, et la similarité cosinus est calculée en
TypeScript par force brute. Sur quelques milliers de notes cela se compte en
millisecondes. `sqlite-vec` ne redeviendrait pertinent qu'au-delà de plusieurs
centaines de milliers de documents — hors de portée de cet usage.

La recherche plein texte, elle, passe par FTS5, compilé par défaut dans SQLite et
donc disponible via `plugin-sql` sans rien ajouter.

## Couche de ports

Le front ne consomme **jamais** les API Tauri directement. Il parle à des
interfaces TypeScript dont l'adaptateur Tauri est une implémentation parmi
d'autres : `VaultPort`, `IndexPort`, `AudioPort`, `TranscriberPort`,
`ExtractorPort`, `ShellPort`, `RunnerPort`.

Règle d'hygiène : aucun `import` de `@tauri-apps/*` hors du répertoire des
adaptateurs.

Le gain est immédiat et indépendant de toute bascule web — l'interface se teste
sur un adaptateur factice, sans Rust ni webview. Voir ADR-0002 pour ce qu'un
mode web ne pourra jamais faire : ouvrir un document natif, capter le son
système, lire le coffre directement.

## État de l'outillage sur la machine cible

Vérifié le 21/10/2026, macOS arm64 :

| Outil | État |
|---|---|
| Node 26.8.1, npm 11.19, pnpm 11.8 | présent |
| Deno 2.9.7 | présent — valide le choix du sidecar |
| Xcode | présent |
| Ollama 0.34.0 | installé, **instance non démarrée** |
| Rust / cargo | **absent — requis pour compiler, mais aucun Rust à écrire (ADR-0005)** |

## Transcription

whisper.cpp tourne en local sur Apple Silicon avec accélération Metal, gratuitement
et avec une bonne qualité en français. **Le service externe de transcription ne
devrait donc pas être nécessaire**, ce qui préserve la contrainte « 100 % local ».

Pour capter l'autre partie d'une visio (Meet, Teams, GChat), il faut capturer le
son système en plus du micro. **BlackHole** le présente comme un périphérique
d'entrée ordinaire, donc `getUserMedia` le capte avec l'API web standard, sans
code natif (voir ADR-0005). Coût : un pilote à installer et un périphérique
agrégé à configurer. Aucune API de visio n'est sollicitée, donc aucune
autorisation d'administrateur de tenant n'est requise.

À cadrer selon le contexte : enregistrer une réunion suppose l'accord des participants.

## Indicateurs

Ce qui est réellement calculable, et utile :

- Actions ouvertes et fermées par semaine, âge des actions ouvertes
- **Actions sans échéance** — signal direct d'éparpillement
- **Projets sans activité depuis N jours** — les sujets qui dorment
- **Notes non rattachées à un projet** — mesure directe du fourre-tout
- Décisions par projet, délai entre évocation et décision
- Réunions par semaine, temps passé, actions générées par réunion
- Avancement par projet : actions terminées sur total, ou jalons franchis

## Points ouverts

- Ollama ou API Claude **par défaut** : les deux implémentations coexistent
  (ADR-0004), reste à mesurer l'écart de qualité sur de vraies transcriptions.
- Multi-langue de l'interface : possible, le format de fichier n'y entre pas
  (voir ROADMAP).
- ~~Obsidian ou Cairn comme point d'entrée~~ : ADR-0018 avait choisi Obsidian,
  ADR-0019 (2026-12-30) revient à l'application ; le plugin suit au mieux.

## Où en est le code

**L'application est la forme principale (ADR-0019, qui remplace ADR-0018).**
Le plugin Obsidian vit dans `obsidian/` et lit le domaine directement dans
`app/src` via `obsidian/src/core.ts` : un changement du domaine doit garder ses
tests verts (`cd obsidian && pnpm test`). Voir `obsidian/README.md` pour ce
qu'il porte.

L'application vit dans `app/`. Voir `app/README.md` pour l'organisation et l'état
de chaque port.

Fait :
- squelette Tauri v2 + Vue 3 + TypeScript + Tailwind v4 ;
- modèle de domaine (six entités) et découpage frontmatter ;
- indicateurs en fonctions pures ;
- couche de ports complète, adaptateur factice amorcé ;
- adaptateur Tauri : coffre réel, ouverture native et index SQLite câblés ;
- index SQLite : FTS5 avec `remove_diacritics`, rétroliens, agrégation en SQL ;
- `Critere` déclaratif comme seule porte d'entrée aux données (ADR-0006) ;
- sidebar : recherche via l'index, arborescence par type, navigation par
  wikilinks avec rétroliens et retour arrière ;
- CSP et capacités verrouillées ;
- 21 tests (constructeur SQL et indicateurs).

- éditeur CodeMirror 6 chargé à la demande, enregistrement différé ;
- aperçu Markdown avec wikilinks cliquables et blocs de requête ` ```hub `
  (table, liste, compteur, barres) ;
- onglets multiples, nouvelle note typée, tri par date ;
- capture audio (micro + son système via BlackHole, mixés) ;
- exécution de cellules TypeScript par Deno, sortie réécrite dans la note ;
- transcription whisper.cpp, conversion audio par l'API Web Audio sans ffmpeg,
  avancement en direct (ADR-0008) ;
- extraction des actions et décisions, deux moteurs derrière un port — Ollama
  en local et Claude via le SDK officiel, même schéma Zod des deux côtés
  (ADR-0004) ;
- dossiers personnalisés à la création, vue par dossier dans la sidebar ;
- propriétés éditables par contrôles typés, tags en pastilles, gestion des tags
  du coffre (renommer, fusionner, supprimer) ;
- note d'exemple montrant blocs de requête et cellules exécutables ;
- éditeur par blocs Milkdown avec menu « / », sous test d'aller-retour et de
  stabilité (ADR-0009) ; CodeMirror conservé en mode Source ;
- menu de réglages : thème à trois états et couleur d'accent, activation par
  fonctionnalité, préférences (modèles, langue, moteur, seuils) ;
- poignées de bloc Milkdown (déplacer, insérer) ;
- thème entièrement en jetons sémantiques, palette personnalisable
  jeton par jeton sur une base claire ou sombre (ADR-0010) ;
- recherche avancée : extraits surlignés, filtres type/tag/projet/dates,
  grammaire (phrases exactes, exclusions), **tags indexés** ;
- panneau latéral pliable (`⌘\`, état persisté) et largeur des notes réglable ;
- raccourcis VS Code : lignes en mode Source, blocs en mode Édition ;
- bouton révélant la note courante dans le panneau latéral ;
- `.gitignore` du coffre complété à l'ouverture (l'audio hors de Git) ;
- rechargement et réindexation incrémentaux, écritures propres filtrées ;
- renommer, déplacer et supprimer une note, avec réécriture des wikilinks ;
- largeur des notes réglable, option pleine largeur ;
- vues Agenda et Décisions, résumé du jour en tête du tableau de bord ;
- sélection d'un passage transformée en action rattachée à sa source ;
- capture rapide : seconde fenêtre et raccourci global (ADR-0011) ;
- correction d'un bug de changement d'heure dans l'arithmétique de dates ;
- ouverture du dépôt d'un projet dans VS Code ou Cursor, par schéma d'URL ;
- modèles de notes et blocs réutilisables, rangés dans `_modeles/` ;
- calendriers iCal Google et Outlook fondus dans l'agenda, plusieurs possibles ;
- images et pièces jointes par glisser-déposer et collage, protocole `asset:` ;
- extraction créant de vraies entités `action` et `decision`, après relecture,
  rattachées à la réunion — la boucle « réunion → tableau de bord » est fermée ;
- vues Semaine et Mois dans l'agenda, en plus de la liste ;
- réglages regroupés sous chaque fonctionnalité ;
- nom, logo et icônes d'application (`marque/`) ;
- champ `debut` sur projets et actions, et vue Gantt (barres, jalons,
  avancement, trois échelles) ;
- polices réglables par rôle, polices système uniquement ;
- diagrammes Mermaid rendus aux couleurs du thème ;
- dimension `contexte` avec filtre global, et coffres multiples avec un index
  par coffre ;
- images affichées dans l'éditeur par blocs comme dans l'aperçu ;
- rafraîchissement automatique des calendriers, et au retour sur l'application ;
- jalons éditables, et clés de champs remises sur le modèle du code ;
- journal des opérations, hors du coffre ;
- diarisation optionnelle par sherpa-onnx — qui a dit quoi ;
- **isolation des fonctionnalités** : un dossier par fonctionnalité sous
  `src/features/`, registre de contributions rendu par le host, et règles de
  couches vérifiées par `architecture.test.ts` ;
- multi-langue français / anglais : l'interface se traduit, le format des
  notes non ; messages portés par chaque fonctionnalité, erreurs portant une
  clé, quatre tests qui empêchent la traduction de pourrir ;
- réglages en page pliable, pilotés par le registre ; les neuf fonctionnalités
  ont un manifeste ;
- pliage des sections d'une note dans l'aperçu ;
- `vue: gantt` dans un bloc `hub` — le diagramme entre dans une note ;
- variables de cellule, deux portées (coffre et note) ;
- lint et format : Biome (`pnpm lint`), règles produit laissées
  aux tests (`architecture.test.ts`, `i18n.test.ts`, `templates.test.ts`) ;
- formatage des notes à l'enregistrement, et relecture qui signale sans
  corriger (liens morts, titres en double, niveaux sautés) ;
- statut **« en attente de quelqu'un »** et indicateur « à faire maintenant » ;
- recherche sémantique câblée : vecteurs Ollama en local, seuil de pertinence ;
- annulation de la dernière opération depuis le journal, qui porte désormais
  les identifiants touchés et non des compteurs ;
- **tests des adaptateurs Tauri** — `SqliteIndex` sur du vrai SQLite via
  `node:sqlite`, `TauriVault` sur un système de fichiers en mémoire ; quatre
  bugs trouvés à la première exécution, tous hérités du passage en anglais ;
- mesure d'échelle : 5 000 notes, index reconstruit en ~220 ms ;
- récurrence (une note réglée repart à sa date suivante) ;
- entretien du coffre : archivage par déplacement sous `archive/`, et pièces
  jointes orphelines listées sans être supprimées ;
- clés d'interface passées à l'anglais, et le filet qui manquait : le test des
  clés mortes était aveugle au catalogue du noyau, et rien ne vérifiait
  l'inverse — une clé appelée mais jamais traduite s'affichait telle quelle à
  l'écran (ADR-0015, section « Suite ») ;
- **une note rendue au disque garde les champs qu'on ne lui connaît pas** :
  `toFile()` n'écrivait que l'entité typée, donc toute clé de frontmatter
  étrangère au modèle disparaissait à la première sauvegarde — contre la
  promesse de l'ADR-0001, et sur n'importe quel coffre ;
- le résumé du jour se taisait dès qu'aucune note n'était un projet ; il ne se
  tait plus que si **rien** n'est typé ;
- l'interface dit « sujet » là où elle disait « projet », et la limite de
  sujets ouverts monte à 100 — un coffre client en suit cinquante ;
- une référence de gabarit qui ne désigne aucune variable tombe au test :
  le passage à l'anglais avait laissé cinq `ref="…"` en français, l'éditeur
  par blocs et l'éditeur de source plantaient en accusant Milkdown, et la
  capture rapide ne donnait plus le focus à son champ ;
- **les variables d'une note s'éditent depuis l'application** : `variables`
  était le seul champ du modèle qu'aucun contrôle ne couvrait, et il fallait
  ouvrir le fichier ailleurs pour en poser une ;
- **une cellule passe une valeur à la suivante** : `vars` s'écrit, la valeur
  voyage par la sortie standard préfixée d'un séparateur ASCII, et rien n'est
  enregistré dans le coffre — ces valeurs vivent le temps où la note reste
  ouverte (la ROADMAP laissait le choix ouvert ; c'est la sérialisation
  explicite, pas un processus persistant) ;
- **« Aller à »** (⌘K) : une palette qui classe le coffre sur une sous-suite,
  deux parcours gloutons notés et le meilleur gardé ;
- **barre latérale navigable** : les dossiers forment un arbre et non plus une
  liste plate, les vues portent une icône, se plient et se cachent une à une ;
- **un lien vers l'extérieur est remis au système**, jamais suivi par la vue
  web — il remplaçait Cairn par la page, sans retour ; `ouvrirUrl` existait
  depuis toujours sans aucun appelant ;
- **Biome lit les gabarits Vue** (`html.experimentalFullSupportEnabled`) : la
  moitié du code `.vue` échappait au linteur comme au formateur. 183
  diagnostics d'accessibilité en sont sortis, tous traités — `biome check`
  est vert ;
- **`systemDark` redevient `system`** : le passage à l'anglais avait collé un
  mot de thème sur la police, la langue et l'éditeur « du système ». Une seule
  ligne de migration a suffi — `normalise()` fait retomber toute valeur
  inconnue sur le défaut, et pour trois champs sur quatre ce défaut *est* la
  bonne valeur ;
- **le filet de traduction attrape le français sans accent** : cinq phrases
  s'affichaient en français dans l'interface anglaise, dont une planquée dans
  un ternaire d'attribut lié. Les mots outils remplacent l'accent comme
  indice de « c'est de la prose » ;
- **la poignée de bloc passe à gauche de la puce** : `BlockProvider` la posait
  au ras du bord gauche du bloc, et pour un élément de liste ce bord est là où
  commence le texte — la puce est dessinée en dehors de la boîte ;
- **un diagnostic emmène à l'endroit qu'il signale** : le numéro de ligne
  n'existe que dans l'éditeur de source, et le mode vers lequel on bascule
  pour corriger est celui par blocs. Chaque diagnostic porte une ancre — la
  cible du lien, ou le titre et son rang parmi les homonymes — et le clic y
  va, dans le mode ouvert. Au passage, les deux catalogues écrivaient
  `{cible}` là où le diagnostic porte `target` : un lien mort était signalé
  sans nommer la note visée ;
- **précédent et suivant**, un fil unique pour la fenêtre, vues et notes
  ensemble — pas un fil par onglet : « Tableau de bord → une action → Revue »
  est un seul mouvement, et le découper laisserait les vues sans histoire ;
- la largeur du panneau latéral se traîne par son bord, et le menu « ⋯ » des
  vues flotte au lieu de pousser — ouvert, il doublait les sept libellés ;
- **l'icône tenait toute la toile** : macOS réserve une marge — sur 1024 px,
  le carré arrondi en occupe 824, centré, de rayon 185,4. Dessinée bord à
  bord, Cairn se posait un quart plus large que ses voisines dans le Dock et
  le sélecteur de fenêtres. La source porte désormais la grille d'Apple ;
- hors paquet `.app` — donc en développement — macOS nomme l'application
  d'après son fichier exécutable, et celui-ci s'appelait « app », comme le
  paquet Cargo. Une cible `[[bin]]` le nomme `Cairn` ;
- **la barre d'outils tenait quinze contrôles et ne tenait pas dans la
  fenêtre** : `minWidth` vaut 720 px, presque tout y était `shrink-0` et rien
  ne passait à la ligne — à cette largeur le bouton des réglages et la pastille
  sortaient par la droite, hors d'atteinte. Trois zones désormais (se
  déplacer · où l'on est · ce qu'on fait), un `flex-wrap` comme filet, et deux
  choses qui ne disaient rien de moins en disparaissant : la pastille
  « Tauri », affichée à chaque lancement, et le chemin du coffre imprimé à
  côté du sélecteur qui porte déjà son nom ;
- **tags et domaines passent dans « Entretien »** : renommer un tag partout ou
  répartir un domaine en trois sont des réécritures sur tout le coffre, pas des
  gestes qu'on fait en écrivant une note. La vue qui archive et liste les
  pièces jointes orphelines est leur place ; la fonctionnalité expose un
  `<slot />`, le host le remplit ;
- **trois props ne se liaient à rien** : `:view-active` sur un composant qui
  déclare `vueActive`, `:unite` sur `unit`, `:tout` sur `whole`. Vue remet
  l'attribut non réclamé à l'élément racine, `vue-tsc` l'autorise pour cette
  raison même, et la prop reste `undefined` — la barre latérale ne marquait
  jamais la vue ouverte, le tableau de bord n'écrivait pas le « j » après un
  âge, et la case « sujets clos » du Gantt ne dessinait rien. Un test les lie
  désormais, comme il lie déjà les `ref=""` ;
- **treize libellés vivaient dans une moustache**, répartis sur huit écrans,
  donc en français dans l'interface anglaise : « Enregistrer », « Extraire »,
  « Fusionner », « Recherche… », « {n} résultats », « Claire », « adaptateur
  factice », « aucune action », et la phrase entière de la capture rapide. Les deux filets d'i18n écartaient
  `{{ … }}` comme « du code, pas du texte affiché » — moitié vrai, et l'autre
  moitié exactement à l'envers. Le troisième filet dit la règle plus simple :
  **une moustache n'affiche pas de prose** ;
- **un panneau se ferme comme tous les panneaux** : Échap, ou un clic à côté.
  « Aller à » le faisait depuis toujours ; les quatre panneaux de la barre ne
  se fermaient qu'en repressant leur propre bouton, donc deux pouvaient se
  superposer et rester posés sur la page ;
- **⌘[ et ⌘← étaient pris, pas partagés** : un raccourci de fenêtre est posé
  sur `window`, donc il se déclenche *après* celui qui avait le focus — et ni
  CodeMirror ni ProseMirror n'arrêtent l'événement, ils se contentent d'un
  `preventDefault()`. Milkdown lie `Mod-[` et `Mod-]` à sortir et rentrer un
  élément de liste, donc dans l'éditeur par blocs — le mode par défaut —
  indenter une liste remontait aussi l'historique. ⌘← et ⌘→ étaient pires :
  rien dans l'application ne les réclame, ce sont ceux du système, et le
  `preventDefault()` de la navigation annulait le déplacement du curseur dans
  **tous** les champs. Les quatre reviennent à qui tient le curseur ; ⌘\ et
  ⌘K restent à la fenêtre, parce qu'aucun éditeur ne les demande et que la
  palette se veut justement depuis une note ;
- **ouvrir un fichier dans son application native ne marchait pas** : la
  capacité `opener:allow-open-path` n'avait aucune portée — celle de `$HOME/**`
  appartient à `fs`, un autre greffon — et les appelants passaient un chemin
  relatif au coffre, que le système résolvait contre le répertoire du
  processus. Le chemin sous le titre, « Finder », l'audio d'une réunion, le
  dépôt d'un sujet : tous échouaient, et sans rien dire, puisque la promesse
  rejetée n'était lue par personne. `absolutePath()` résout, l'adaptateur s'en
  sert pour chaque chemin, et `onErrorCaptured` porte l'échec à la bannière ;
- **`liens:`** sur toute note : libellé → adresse ou chemin, édité dans les
  propriétés, ouvert en un clic depuis des pastilles sous le titre. Au
  passage, un champ du modèle écrit sous une forme qu'on ne sait pas lire
  (`variables:` en liste) n'est plus effacé à la première sauvegarde ;
- **l'intitulé d'un jalon mesurait dix pixels** : `w-full` l'emportait sur
  la largeur que chaque ligne se donne, si bien que la date prenait toute la
  ligne — et la valeur d'une variable comme l'adresse d'un lien aussi ;
- **panneau de droite** (⌥⌘B) : plan, rétroliens, notes proches. Le plan va
  au titre dans le mode ouvert, et l'éditeur par blocs défile enfin jusqu'à
  la cible — les diagnostics posaient la sélection sans faire défiler ;
- **rattachement en masse** : sélection à la Finder dans la barre latérale
  (⌘-clic, ⇧-clic, ⌘-clic sur un en-tête), puis un sujet ou une échéance pour
  toute la sélection. Une réunion reçoit le sujet en plus des siens ; ce qui
  ne porte pas le champ est compté, pas forcé ; le journal garde la valeur
  d'avant de chaque note, et l'annulation épargne celles retouchées depuis ;
- **la recherche sélectionne par critère** : `sans: projet | echeance` dans
  `Criterion` et les blocs `hub`, deux filtres et des cases à cocher dans la
  recherche avancée. Une réunion rattachée passait pour « sans sujet » (ses
  sujets vivent dans `projets`), et les modèles de `_modeles/` sortaient en
  tête — en rattacher un rattachait toutes les notes créées depuis lui ;
- le résumé du jour affichait « depuis {jours} jours » : le domaine passe
  `dayCount`, les catalogues attendaient encore le nom français. Un test
  confronte désormais chaque message de signal aux paramètres fournis ;
- ajouter un coffre par le sélecteur passe par `adoptVault`, comme depuis
  l'accueil : la copie qu'en faisait `addVault` ne journalisait rien et
  gardait l'historique ← →, qui renvoyait vers l'ancien coffre ;
- **versions** : un numéro unique dans les trois manifestes (vérifié par un
  test), `pnpm release` qui date le `CHANGELOG.md`, commite et étiquette, et
  une fenêtre « Nouveautés » qui lit ce même fichier — une fois après chaque
  mise à jour, et à la demande depuis les réglages ;
- **contrat des fonctionnalités** (ADR-0017) : pas de greffons tiers ni de
  second dépôt, mais un registre complet — blocs de code, fenêtre, réglages
  déclarés, commandes de palette — et `features/api.ts` / `ui-api.ts` comme
  seule porte vers le noyau, tenue par `architecture.test.ts`. L'ancienne
  règle ne voyait pas `'../../hub/domain/hub'` : l'export et les cellules
  puisaient dans `hub` sans que rien ne le dise ;
- 867 tests.

Voir `README.md` pour la liste complète des fonctionnalités et `ROADMAP.md`
pour ce qui reste ouvert.

Excalidraw écarté (ADR-0007 rejetée) : pas de React, les schémas restent ouverts
dans leur application native.

## Versions

À chaque avancée visible, une entrée sous `## [Non publié]` de `CHANGELOG.md`,
écrite pour qui se sert de l'application : la fenêtre « Nouveautés » l'affiche
telle quelle. Le détail technique reste dans le message de commit. Publier :
`pnpm release patch|minor|major` depuis `app/` (voir `README.md`, « Versions »).

## Préalable recommandé avant de développer

Tester Obsidian avec Dataview, Tasks et Templater sur une soirée. Cette
combinaison couvre probablement 60 à 70 % du besoin — notes typées par modèle,
requêtes, tableaux de bord. Ce qu'elle ne couvrira pas : l'enregistrement et la
transcription intégrés, de vrais indicateurs calculés, et la contrainte de saisie.
Ce test délimite précisément ce que l'application doit apporter.
