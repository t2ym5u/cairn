# Journal des versions

Format inspiré de [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/).
Le produit suit [SemVer](https://semver.org/lang/fr/).

> **Avant ce fichier.** Cairn a vécu 127 commits sans journal de versions, et
> aucune version n'a encore été publiée — l'application est en `0.1.0` depuis
> le premier jour. Ce qui précède se lit dans `git log`, dont les messages sont
> écrits pour ça, et dans la liste « Où en est le code » de `CLAUDE.md`, plus
> détaillée que ce fichier ne le sera jamais. Rien n'a été reconstitué après
> coup ici : ce journal commence le jour où il est créé.

## [Non publié]

### Corrigé

- **Trois props ne se liaient à rien.** `:view-active` sur un composant qui
  déclare `vueActive`, `:unite` sur `unit`, `:tout` sur `whole` — des restes du
  passage à l'anglais. Vue remet l'attribut non réclamé à l'élément racine et
  `vue-tsc` l'autorise pour cette raison même : la barre latérale ne marquait
  jamais la vue ouverte, le tableau de bord n'écrivait pas le « j » après l'âge
  moyen des actions, et la case « sujets clos » du Gantt ne dessinait rien.
- **Treize libellés restaient en français dans l'interface anglaise**, répartis
  sur huit écrans : « Enregistrer », « Arrêter », « Extraire », « Extraction… »,
  « Renommer », « Fusionner », « Recherche… », « {n} résultats », « Claire »,
  « Sombre », « aucune action », « adaptateur factice », et la phrase entière de
  la capture rapide.
- **La barre du haut ne tenait pas dans sa propre fenêtre.** `minWidth` vaut
  720 px ; la barre portait quinze contrôles dans une rangée sans passage à la
  ligne, presque tous `shrink-0`. À cette largeur, le bouton des réglages et la
  pastille sortaient par la droite, hors d'atteinte.
- **`⌘[` `⌘]` `⌘←` `⌘→` étaient pris, pas partagés.** Un raccourci de fenêtre se
  déclenche après celui qui avait le focus, et les deux éditeurs n'arrêtent pas
  l'événement. Milkdown lie `⌘[` et `⌘]` à sortir et rentrer un élément de
  liste : dans l'éditeur par blocs — le mode par défaut — indenter une liste
  remontait aussi l'historique. Pire pour `⌘←` et `⌘→`, que rien dans
  l'application ne réclame : le `preventDefault()` de la navigation annulait le
  déplacement natif du curseur dans **tous** les champs.
- Quatre chemins de fichiers morts dans `app/README.md`, eux aussi laissés par
  le passage à l'anglais.

### Modifié

- **La barre du haut est en trois zones** : se déplacer, où l'on est, ce qu'on
  fait. Elle passe à la ligne plutôt que de déborder. La pastille « Tauri »,
  affichée à chaque lancement sans rien dire, disparaît ; seul « adaptateur
  factice » demeure. Le chemin du coffre ne s'affiche plus à côté du sélecteur
  qui porte déjà son nom.
- **Tags et domaines passent dans « Entretien ».** Renommer un tag partout,
  fusionner deux domaines, répartir un domaine en trois sont des réécritures sur
  tout le coffre, du même ordre que l'archivage — pas des gestes qu'on fait en
  écrivant une note.
- **Un panneau se ferme comme tous les panneaux** : Échap, ou un clic à côté.
  Les quatre panneaux de la barre ne se fermaient qu'en repressant leur propre
  bouton, donc deux pouvaient se superposer et rester posés sur la page.

### Ajouté

- Un test qui lie chaque prop passée à une prop déclarée, comme le test existant
  sur les `ref=""`.
- Un troisième filet d'internationalisation : **une moustache n'affiche pas de
  prose**. Les deux filets existants écartaient `{{ … }}` comme « du code, pas
  du texte affiché » — moitié vrai, et l'autre moitié exactement à l'envers.
- 789 → 804 tests.
