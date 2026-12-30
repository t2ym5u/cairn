# 0010. Jetons sémantiques pour le thème, et palette personnalisable

- **Statut** : remplacé par ADR-0018
- **Date** : 2026-10-21
- **Portée** : personal-hub

## Contexte

Le thème clair/sombre était écrit en dur dans chaque composant, sous forme de
paires Tailwind (`bg-white dark:bg-stone-900`, `text-stone-500`, …) : plus de
soixante utilitaires de couleur distincts répartis sur dix-neuf fichiers.

Conséquence : **aucune personnalisation n'était possible** sans réécrire tous
les composants. Les réglages ne pouvaient offrir qu'une couleur d'accent, ce qui
est une teinte, pas un thème.

## Décision

**Aucune couleur n'est écrite dans un composant.** Les composants ne nomment que
des rôles — `bg-surface`, `text-doux`, `border-bordure`, `text-alerte` — exposés
comme utilitaires Tailwind via `@theme`, et pointant chacun vers une variable
`--th-*` redéfinissable à la racine.

Trois conséquences directes :

1. **Les variantes `dark:` disparaissent des composants.** Le mode sombre n'est
   plus l'affaire du composant mais du jeton. Un composant s'écrit une fois.
2. **La palette sombre est choisie, pas inversée.** Ce sont des valeurs calées
   sur la surface sombre, pas une permutation automatique de la palette claire.
3. **Les couleurs d'état sont réservées** — alerte, erreur, succès — et ne sont
   jamais réemployées comme couleur décorative.

**Thème personnalisé** : une base (claire ou sombre) plus des redéfinitions
jeton par jeton. Les jetons non redéfinis viennent de la base, donc une palette
partielle reste cohérente.

Seuls sept jetons sont exposés au réglage — arrière-plan, panneaux, survol,
texte, texte secondaire, bordures, liens. Les vingt-cinq jetons sémantiques
couvrent des rôles dont la plupart se déduisent ; les donner tous à régler
produirait surtout des thèmes illisibles.

## Conséquences

- Le balayage a réécrit dix-neuf fichiers. La vérification est mécanique :
  `grep` sur les utilitaires de couleur en dur doit **ne rien rendre**.
- `appliquer()` nettoie les jetons en ligne avant d'écrire : sans cela, retirer
  une couleur de la palette la laisserait collée au document jusqu'au
  rechargement. C'est testé.
- Un jeton mal formé dans la configuration est ignoré et retombe sur la base,
  plutôt que de produire une couleur invalide.
- Nouvelle règle de contribution : **tout nouveau composant utilise des jetons.**
  Une couleur en dur réintroduit le problème que cette décision supprime.
