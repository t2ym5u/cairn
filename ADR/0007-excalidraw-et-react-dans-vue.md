# 0007. Excalidraw : embarquer React dans l'application Vue

- **Statut** : **rejeté** — arbitrage rendu le 21/10/2026 : pas de React
- **Date** : 2026-10-21
- **Portée** : personal-hub

## Contexte

Besoin exprimé : dessiner des schémas dans le coffre, et **relier les éléments
d'un schéma aux notes**.

Excalidraw ne se distribue que comme **composant React**. Il n'existe pas de
version agnostique ni de portage Vue maintenu. Le besoin entre donc en tension
avec le choix de Vue (ADR-0002).

## Options envisagées

| Option | Format | Coût | Liens vers notes |
|---|---|---|---|
| Excalidraw via React embarqué | `.excalidraw` natif | react + react-dom + excalidraw | natif (`link` sur élément) |
| tldraw | propriétaire | également React, même coût | natif |
| Konva ou Fabric.js | à inventer | léger, agnostique | à construire entièrement |
| Aucun schéma dans l'app | — | nul | — |

Konva et Fabric sont des bibliothèques de canevas, pas des outils de schéma :
retenir cette voie reviendrait à écrire un éditeur de schémas, soit exactement
le genre de réécriture que ce projet évite partout ailleurs.

## Décision proposée, NON retenue

Embarquer React **uniquement** pour Excalidraw. React rend dans un nœud du DOM
que Vue lui confie ; les deux frameworks cohabitent sans conflit, chacun
propriétaire de son sous-arbre.

Conditions qui rendent le coût acceptable :

1. **Chargement différé.** Le bundle React + Excalidraw n'est tiré qu'à
   l'ouverture d'un schéma. Le démarrage de l'application n'est pas affecté —
   c'est déjà le traitement appliqué à CodeMirror.
2. **Confinement.** React ne sort pas de `src/ui/schema/`. Aucun composant Vue
   n'en dépend, aucun état partagé : seul un adaptateur fait le pont.
3. **Format de stockage compatible Obsidian.** Les schémas sont écrits au format
   du greffon Excalidraw d'Obsidian — un fichier `.excalidraw.md`, Markdown
   portant le JSON du dessin. C'est ce qui préserve ADR-0001 : le coffre reste
   ouvrable dans Obsidian, schémas compris.

## Liens entre schémas et notes

Excalidraw porte nativement une propriété `link` sur chaque élément. Le clic
déclenche un rappel que l'on résout comme un wikilink, avec la même fonction que
le reste de l'application.

Conséquence à ne pas manquer : **l'extraction des liens doit traiter les
`.excalidraw.md`**, faute de quoi les rétroliens seraient unidirectionnels — une
note saurait pointer vers un schéma, mais aucun schéma n'apparaîtrait dans les
rétroliens de la note qu'il cite.

## Conséquences

- L'application cesse d'être mono-framework. C'est le vrai coût, et il est
  structurel plutôt que technique : toute personne reprenant le code devra
  connaître les deux.
- Le poids total augmente nettement, sans effet sur le démarrage grâce au
  chargement différé, et sans coût réseau puisque tout est local.
## Ce qui a été retenu

**Pas de React, donc pas d'Excalidraw embarqué.** L'application reste
mono-framework.

Les schémas restent des fichiers du coffre, ouverts dans l'application native par
`ShellPort` — ce qui **fonctionne déjà**, sans une ligne de code supplémentaire.
Une note peut les citer comme n'importe quel fichier, et le clic sur le chemin
les ouvre dans Excalidraw Desktop ou l'éditeur par défaut.

Limite acceptée : pas d'édition de schéma dans l'application, et pas de liens
d'un élément de schéma vers une note. À rouvrir si un portage Vue d'Excalidraw
apparaît, ou si l'édition intégrée devient un besoin réel à l'usage.
