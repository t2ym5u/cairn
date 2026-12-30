# 0014. Cairn devient le seul point d'entrée, et le modèle refuse

- **Statut** : accepté — en partie remplacé par ADR-0018, rétabli par ADR-0019
- **Date** : 2026-10-27
- **Portée** : personal-hub

## Contexte

Deux questions restaient ouvertes depuis `CLAUDE.md`, et elles n'en faisaient
qu'une.

**La première** : garder Obsidian ouvert en parallèle, ou faire de Cairn
l'unique point d'entrée ? Elle est tranchée : **Obsidian est abandonné.**

**La seconde** est plus grave, et c'est un constat d'échec partiel. Le pari du
produit est écrit noir sur blanc : « la structure est portée par le modèle de
données, pas par la discipline de l'utilisateur ». Vérification faite,
`domain/creation.ts` ne contient **aucun refus**. Rien n'empêche d'ouvrir
quarante projets actifs, de créer des actions sans échéance, d'accumuler des
notes orphelines.

Le modèle *type* et *mesure*. Il ne dit jamais non. La structure repose donc
toujours sur la discipline — exactement ce qui a échoué dans Obsidian. La
seule différence est que l'échec est désormais chiffré.

Pire : la capture rapide dépose dans `inbox/` et rien ne demande jamais de la
retrier. Une fonctionnalité conçue pour ne pas perdre une idée s'est révélée
un générateur de dispersion.

Et un troisième constat, de notre fait : **l'outil est devenu un endroit où se
disperser**. Quatre-vingt-dix-neuf réglages, treize fonctionnalités, huit
types de vue de bloc. Un produit fait pour empêcher la dispersion qui offre
autant de façons d'arranger les choses a reproduit le problème d'un étage.

## Décision

**1. Cairn est le seul point d'entrée.** Obsidian n'est plus ouvert sur le
coffre.

Le format, lui, **ne change pas** : le coffre reste du Markdown avec
frontmatter, versionné en Git (ADR-0001). Abandonner Obsidian n'est pas
abandonner la portabilité — c'est elle qui garantit que les notes survivent à
l'abandon de cette application, et cette garantie prend d'autant plus de
valeur qu'il n'y a plus de second lecteur.

Conséquence assumée : **l'éditeur doit être suffisant**, puisqu'il n'y a plus
de recours. « Suffisant » est une barre, pas une poursuite : il doit permettre
d'écrire sans gêne, pas rivaliser indéfiniment.

**2. Le modèle refuse.** Trois contraintes, et ce sont des refus, pas des
avertissements :

- une **limite de projets actifs**, au-delà de laquelle ouvrir un projet exige
  d'en mettre un en pause ;
- une **inbox qui doit se vider** : une capture non triée est un signal qui
  s'aggrave, pas un fichier qui dort ;
- une **revue périodique** dont l'absence est elle-même un indicateur.

**3. On arrête d'ajouter des façons d'arranger.** Toute nouvelle option de
présentation est désormais à justifier contre ce critère : *répond-elle à une
question qu'on se pose devant ses notes ?*

## Conséquences

Acquis :

- le pari du produit devient vrai, au lieu d'être une intention ;
- la revue donne un moment où la dispersion se regarde, ce qu'aucun tableau de
  bord ne fait — un tableau de bord montre, une revue demande ;
- la question « Obsidian ou Cairn » cesse de se reposer à chaque arbitrage.

Coûts, et ils sont réels :

- **un refus agace.** Une limite qu'on contourne en passant un projet en pause
  pour la forme ne vaut rien ; elle ne tient que si elle est réglable et que
  le réglage est un choix conscient.
- **plus de filet.** Un bogue d'édition ne se contourne plus en ouvrant
  Obsidian. Le test d'aller-retour Milkdown passe du statut de garde-fou à
  celui de ligne de vie.
- **une dette d'édition à solder.** Les manques de l'éditeur qu'on pouvait
  renvoyer à Obsidian deviennent des manques tout court.

## Alternatives écartées

- **Obsidian édite, Cairn structure.** Cohérent sur le papier, et c'était ma
  recommandation. Écarté parce que deux applications sur un coffre, c'est deux
  endroits où chercher et deux endroits où ranger — soit la dispersion qu'on
  combat, à l'échelle des outils.
- **Avertir plutôt que refuser.** Un avertissement qu'on peut ignorer sera
  ignoré ; c'est précisément le mécanisme par lequel les méthodes empilées sur
  Obsidian s'effondrent.
- **Abandonner le Markdown puisqu'Obsidian part.** Ce serait confondre le
  lecteur et le format. Le Markdown est la garantie de survie des notes, pas
  une concession à Obsidian.

## Suite — 28/10/2026 : le refus devient un réglage

Cet ADR a écarté l'avertissement nommément : « un avertissement qu'on peut
ignorer sera ignoré ». La limite de sujets ouverts porte désormais un mode,
`block` ou `warn`, et `block` reste le défaut.

Ce n'est pas un reniement, c'est le constat de ce qui se passait sans lui.
Le plafond du réglage a été porté à cent pour un coffre client qui suit
cinquante sujets. Quelqu'un qui trouve la limite gênante ne la débat pas : il
l'élève. À cinquante, à cent — et la règle meurt en silence, sans que rien
dans l'application ne dise qu'elle est morte.

**Un mode nommé meurt à voix haute.** C'est une ligne dans les réglages, le
dialogue de refus affiche en toutes lettres qu'il est en mode avertissement,
et « Continuer quand même » y est délibérément le bouton discret, pas le
bouton principal. On peut le compter, on peut le voir, on peut revenir
dessus. Une limite réglée à cent ne se voit nulle part.

Le signal d'ADR-0016 reste donc valable, et se précise : ce qu'il faut
surveiller n'est pas la valeur de la limite, c'est **le mode**. Un coffre où
`projectLimitMode` vaut `warn` depuis des mois est un coffre où le modèle ne
refuse plus — et l'argument principal contre le plugin Obsidian tombe avec
lui.
