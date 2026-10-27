# 0015. Tout le code en anglais, l'interface en français ou en anglais

- **Statut** : accepté
- **Date** : 2026-10-27
- **Portée** : personal-hub
- **Précise** : [ADR-0012](0012-code-en-anglais-coffre-en-francais.md)

## Contexte

L'ADR-0012 avait tracé la frontière entre ce qui est du code et ce qui est le
format du coffre, puis n'en avait tenu que la moitié. Sa propre table concédait
« textes d'interface, tests, documentation : français », et ses conséquences
inscrivaient la dette noir sur blanc : « les commentaires et les noms de
fichiers restent en français — c'est une dette assumée, pas un oubli ».

Depuis, le multi-langue est arrivé : l'interface se lit en français ou en
anglais, et les chaînes vivent dans des catalogues. La moitié concédée n'a donc
plus de raison d'être — sauf pour les catalogues eux-mêmes, qui sont de la
prose destinée à l'écran.

À l'ouverture : 1 478 identifiants déclarés dont une large part en français,
838 blocs de commentaire ou titres de test français, 27 729 lignes.

## Décision

**Trois couches, et une seule frontière qui compte.**

| Couche | Langue | Pourquoi |
|---|---|---|
| Identifiants, commentaires, titres de tests, clés d'interface | **anglais** | ce qu'un contributeur lit |
| Valeurs des catalogues `i18n/` | **fr et en** | ce que l'utilisateur lit |
| Format du coffre | **français** | ce que l'utilisateur écrit |

La troisième ligne ne bouge pas, et son argument a changé depuis l'ADR-0012.
Ce n'est plus Obsidian — l'ADR-0014 l'a abandonné. C'est que `titre:`,
`statut: actif`, la grammaire des blocs ` ```hub `, les variables `{{heure}}` et
les dossiers `projets/`, `_modeles/` sont **écrits à la main par l'utilisateur
dans ses fichiers**. Les traduire créerait deux dialectes de coffre selon la
langue de l'interface, et casserait toutes les notes déjà écrites.

## Les mots qui sont des deux côtés

C'est là que le travail s'est fait, et les tests les ont tous nommés :

| Mot | Reste français parce que |
|---|---|
| `agregat`, `chronologie`, `grouperPar`, `sur`, `valeur` | clés et valeurs d'un bloc ` ```hub ` |
| `heure`, `titre` | variables d'un modèle, tapées à la main |
| `texte`, `lien` | jetons de thème, repris dans `--th-*` et dans les classes |
| `dormants`, `sansEcheance` | étapes de revue, stockées |
| `modele` | colonne SQL — elle gagne un alias, pas un nouveau nom |

La règle qui s'en dégage : **un mot qui traverse le disque ou l'écran est une
donnée, et une donnée ne se renomme pas.**

## Sur la méthode

Un renommage par expression régulière sur 27 000 lignes ne marche pas. Trois
tentatives ont été annulées, chacune pour une raison différente :

1. une apostrophe française dans un commentaire — « l'ordre » — ouvre une
   fausse chaîne qui avale le code jusqu'à la suivante ;
2. un littéral d'expression régulière peut contenir un accent grave
   (`/```…```/`) ou un guillemet (`/"/`) ;
3. un gabarit peut en contenir un autre dans son interpolation, et une
   expression régulière peut se trouver à l'intérieur d'une interpolation.

L'outil final est un scanner récursif écrit à la main. Ce qui donne le droit de
s'en servir n'est pas sa lecture mais une vérification : **appliqué avec une
substitution neutre, il doit rendre chaque fichier identique à lui-même.** Les
239 fichiers passent.

Les catalogues `i18n/` sont exclus de tout renommage automatique. Ils
contiennent de la prose, et une passe précédente y avait écrit « Board de
bord » et « Notes orphans ».

## Conséquences

- Les clés d'interface suivent le code : `tranche.` devient `bucket.`,
  `jeton.` devient `token.`, `dashboard.tableauDeBord` devient
  `dashboard.title`. Le test des clés mortes a rattrapé une vingtaine de clés
  renommées d'un seul côté — le compilateur n'en voit aucune.
- Les props et événements de composants sont du code : `@creer-nouveau`
  devient `@create-new`, `:tags-connus` devient `:known-tags`. Le kebab échappe
  au renommage par mot ; seul le typage des gabarits s'en plaint.
- **Les ADR, la ROADMAP et les README restent en français.** Ce n'est pas du
  code ; c'est la langue dans laquelle ce projet se pense.
- Le prompt d'extraction (`features/extraction/domain/extraction.ts`) reste
  français lui aussi, et le fichier le dit : ce sont des instructions envoyées
  au modèle pour une réunion tenue en français, et sa dernière ligne lui
  demande de répondre dans cette langue. Le faire suivre la langue de la
  transcription est une fonctionnalité, pas un renommage.

## Suite : ce que la passe avait laissé derrière elle

Écrit après coup, parce que les conséquences ci-dessus affirment une chose
fausse et qu'une ADR qui se trompe sur son propre bilan est pire qu'une ADR
absente.

**Le test des clés mortes n'avait rien rattrapé du tout.** Il cherchait à
exclure les catalogues de son balayage avec un motif exigeant le segment
`i18n/` ; or le glob rend les catalogues du noyau sous la forme `./fr.ts`, et
seuls ceux des fonctionnalités portent `../features/x/i18n/fr.ts`. Les clés du
noyau se validaient donc elles-mêmes : chaque clé était « appelée » par sa
propre ligne de traduction. Le test était vert et ne regardait rien.

**Les catalogues étant exclus du renommage, les appels sont partis seuls.** La
passe a renommé `t('onboarding.ouvrir')` en `t('onboarding.open2')` sans
toucher à la clé traduite, et rien ne s'en est plaint : le compilateur ne voit
pas une chaîne, et le seul test qui aurait pu était aveugle. À l'écran, le
bouton affichait `onboarding.open2`. Sept clés étaient dans ce cas.

**Le mot `trier` a été perdu.** La grammaire des blocs ` ```hub ` acceptait
`sortBy` au milieu de `texte`, `types`, `depuis`, `limite`. C'est précisément
ce que la règle de cette ADR interdit : `trier:` est tapé à la main dans les
notes, les README le documentent, et toute note qui s'en servait ne compilait
plus. Le mot est rendu à la grammaire.

Trois corrections en découlent :

1. le filtre d'exclusion reconnaît les deux formes de chemin ;
2. un second test prend le problème par l'autre bout — **toute clé appelée doit
   être traduite**. C'est celui qui voit ce que l'utilisateur voit, puisqu'une
   clé manquante s'affiche telle quelle. Il a trouvé six clés cassées de plus ;
3. les catalogues sont passés à l'anglais à la main, clé par clé, en gelant les
   familles dont le suffixe vient du coffre — `statut.`, `origine.`, `type.`,
   `recurrence.`, `token.`, `field.`, les étapes de revue et les règles de
   formatage, qui sont des valeurs stockées et non des mots de code.

La leçon n'est pas « il fallait renommer les catalogues aussi ». C'est qu'un
renommage qui épargne une moitié d'un couple doit être tenu par un test qui
regarde les deux moitiés — et qu'un test vert n'est une preuve que si on l'a
vu rouge une fois.
