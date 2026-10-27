## Contexte

Il fallait choisir où vivent les notes : une base de données propre à
l'application, ou des fichiers Markdown ordinaires.

Une base interne aurait permis des requêtes plus riches et une structure plus
stricte. Elle aurait aussi enfermé les notes : plus lisibles ailleurs, plus
récupérables si l'application est abandonnée.

## Choix

**Le coffre est un dossier de fichiers Markdown à frontmatter YAML**,
versionné en Git. SQLite ne sert que d'index, reconstructible à tout moment
depuis les fichiers.

## Conséquences

- Les notes survivent à l'abandon de l'application — c'est la raison
  principale, et elle prend d'autant plus de valeur qu'aucun autre lecteur
  n'est ouvert sur le coffre.
- Git rend réversible tout ce que Cairn écrit : renommages, fusions de tags,
  créations en lot.
- Les clés du frontmatter restent en français et ne suivent pas la langue de
  l'interface : elles sont le format, et les traduire rendrait un coffre non
  portable.
- Quelques requêtes restent plus lourdes qu'en base pure. Le prix est accepté.
