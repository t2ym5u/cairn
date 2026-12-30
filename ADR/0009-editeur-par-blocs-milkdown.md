# 0009. Éditeur par blocs Milkdown, sous garantie d'aller-retour

- **Statut** : remplacé par ADR-0018
- **Date** : 2026-10-21
- **Portée** : personal-hub

## Contexte

Demande d'un éditeur « proche de Notion » : édition par blocs, menu « / »,
rendu en place plutôt que source Markdown brute.

Le danger n'est pas le choix de la bibliothèque, c'est le principe : **un
éditeur WYSIWYG au-dessus d'un fichier Markdown le réécrit à chaque
enregistrement.** Tout ce que son schéma ne modélise pas est détruit — et le
coffre est la source de vérité (ADR-0001).

## Options envisagées

| Option | Markdown natif | Vue 3 | Verdict |
|---|---|---|---|
| Milkdown (ProseMirror + remark) | oui | oui | **retenu** |
| TipTap | sérialisation par extensions, plus lossy | oui | écarté |
| BlockNote | — | non, React | écarté (même mur qu'ADR-0007) |
| Editor.js | non, format JSON propriétaire | agnostique | écarté, incompatible ADR-0001 |
| CodeMirror en aperçu vivant | pas de sérialisation du tout | oui | conservé comme mode « Source » |

## Ce que le test a établi, avant toute ligne d'interface

`milkdown.test.ts` a été écrit **en premier**, sur un document portant toutes
nos constructions. Verdict du schéma par défaut :

| Construction | Résultat |
|---|---|
| ` ```hub ` | préservée |
| ` ```ts run ` | **détruite** → ` ```ts ` |
| `[[lien]]` | **détruite** → `\[\[lien]]` |
| Cases à cocher | préservées |

Deux ruptures silencieuses : les cellules cessaient d'être exécutables, les
wikilinks cessaient d'être des liens. Aucune n'aurait produit d'erreur — juste
un coffre dégradé, une note à la fois.

## Décision

Milkdown, **sous deux correctifs séparés à dessein** :

- `milkdown/cloture-meta.ts` — rustine : fait porter `meta` au nœud de clôture.
  Elle n'existe que par limitation de Milkdown et disparaîtra si l'amont la
  porte un jour.
- `milkdown/wikilink.ts` — fonctionnalité : le wikilink devient un nœud en ligne
  à part entière, donc aussi cliquable dans l'éditeur. Durable : c'est là que
  viendront la complétion des cibles et l'affichage du titre.

**Trois modes** plutôt qu'un : `Aperçu` (rendu, blocs de requête exécutés),
`Édition` (Milkdown par blocs, menu « / »), `Source` (CodeMirror, Markdown brut).
Le mode Source reste la porte de sortie quand une construction résiste à
l'éditeur par blocs — `jalons` en est déjà un cas.

## Conséquences

- **Le test de stabilité est la garantie centrale** : ouvrir puis enregistrer une
  note sans la toucher ne doit produire aucune dérive, sinon chaque consultation
  salirait l'historique Git du coffre. Ne jamais modifier un correctif sans le
  relancer.
- Toute construction future — nouvelle clôture, nouvelle syntaxe — doit être
  ajoutée au document du test **avant** d'être ajoutée au produit.
- Milkdown est chargé à la demande : 462 Ko qui n'entrent pas au démarrage.
- Le frontmatter n'est pas concerné : il est découpé en amont par le coffre
  (ADR-0001) et ne traverse jamais l'éditeur.
