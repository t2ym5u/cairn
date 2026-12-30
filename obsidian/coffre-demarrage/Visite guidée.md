---
type: note
---

# Visite guidée

Tout ce que Cairn ajoute à Obsidian, une ligne par geste. Les commandes se lancent
depuis la palette (**⌘P**), en tapant « Cairn ».

> [!tip] Un coffre vide n'a rien à montrer
> Palette → **Cairn : ajouter les données de démonstration**. Une trentaine de notes
> inventées, datées autour d'aujourd'hui, avec un peu de désordre volontaire (retards,
> sujet qui dort, note orpheline). **Cairn : retirer les données de démonstration**
> les remet à la corbeille.

## Saisir

| Geste | Comment |
|---|---|
| Nouveau sujet, action, réunion, décision, note, personne | bouton **⊞** à gauche, ou « Cairn : nouvelle entité » |
| Limite de sujets actifs | « Nouveau sujet » refuse au-delà de la limite et propose d'en mettre un en pause |
| Capture rapide | « Cairn : capture rapide », ou de l'extérieur : `obsidian://cairn-capture?text=…` |
| Actions, récurrence, calendrier, kanban | **TaskNotes**, préréglé sur les champs de Cairn (dossier `actions/`) |

## Réunions

| Geste | Comment |
|---|---|
| Enregistrer (micro, et son de la visio avec BlackHole) | bouton **micro** à gauche |
| Transcrire en local (whisper.cpp), qui a dit quoi en option | automatique après l'enregistrement, ou « Cairn : transcrire la réunion » |
| Extraire actions et décisions (Ollama ou Claude), avec relecture | « Cairn : extraire actions et décisions » |

## Voir

| Vue | Où |
|---|---|
| Tableau de bord : actions ouvertes, sujets, décisions, indicateurs, Gantt | [[tableau-de-bord.base]] |
| Requêtes dans une note : table, liste, compteur, barres, kanban, calendrier, chronologie, Gantt | [[notes/requetes]] |
| Résumé du jour, et ce qui dérape | **Cairn** en bas à droite, ou « Cairn : résumé du jour » |
| Revue hebdomadaire | bouton **liste cochée** à gauche, ou « Cairn : revue » |

## Exécuter

| Geste | Où |
|---|---|
| Bloc ` ```js ` / ` ```ts ` exécutable, sorties gardées dans la note | [[notes/cellules]] |
| Variables de cellule (coffre, note, cellule précédente) | [[notes/cellules#Passer une valeur d'une cellule à l'autre]] |
| Lancer `open`, `code`, `cursor` sur un fichier ou un dossier | ` ```sh run `, ou « Cairn : lancer une commande » |

Essaie ici même :

```js
console.log(`Il est ${new Date().toLocaleTimeString("fr-FR")}`)
```

## Chercher

| Geste | Commande |
|---|---|
| Par le sens, pas par les mots (Ollama, rien ne sort de la machine) | « Cairn : chercher par le sens » |
| Notes proches de celle ouverte | « Cairn : notes proches de celle-ci » |

## Sortir, ranger, revenir en arrière

| Geste | Comment |
|---|---|
| Export Word d'une note, d'un dossier, d'une sélection | « Cairn : exporter en Word », ou clic droit dans l'explorateur |
| Archiver ce qui est réglé, repérer les pièces jointes orphelines | « Cairn : entretien du coffre » |
| Journal des opérations, annuler la dernière | « Cairn : journal des opérations », « Cairn : annuler la dernière opération » |
| Vérifier ce qu'il faut installer sur la machine | « Cairn : vérifier l'installation » |
