# 0013. Deux découpages : le noyau par couche, les fonctionnalités par dossier

- **Statut** : accepté
- **Date** : 2026-10-21
- **Portée** : personal-hub

## Contexte

Le code était organisé **par couche technique** — `domain/`, `ports/`,
`adapters/`, `ui/`. Ce découpage sert bien son objet : il isole l'application
de Tauri (ADR-0002) et garde le domaine testable sans webview.

Il n'isole pas les fonctionnalités entre elles. Mesure prise avant travaux :
la transcription touchait **22 fichiers répartis dans quatre dossiers**.
Conséquences concrètes :

- pour comprendre la transcription, il fallait ouvrir quatre dossiers ;
- pour la supprimer, il fallait la chercher ;
- `NoteVue` citait `<Transcription>` et `<Extraction>` en dur dans son gabarit
  et portait **une prop de port par fonctionnalité** : ajouter la dixième
  imposait de rééditer le host ;
- l'interdiction d'importer `@tauri-apps/*` hors des adaptateurs ne tenait que
  par discipline — exactement le reproche fait à Obsidian par ce produit.

La tentation était de tout basculer en *vertical slices*. Elle est mauvaise :
le coffre, l'index, le frontmatter et les vues ne sont pas des fonctionnalités
optionnelles, ce sont **le produit**. Les découper par fonctionnalité
disperserait un noyau cohérent pour rien.

## Décision

**Deux découpages, selon ce qu'on découpe.**

| Quoi | Découpage | Où |
|---|---|---|
| Le noyau — coffre, index, frontmatter, entités, vues | par couche | `domain/`, `ports/`, `adapters/`, `ui/` |
| Ce qui est optionnel et désactivable | par fonctionnalité | `features/<id>/{feature.ts, domain/, adapters/, ui/}` |

Chaque fonctionnalité expose un **manifeste** (`feature.ts`) qui déclare son
identifiant, son libellé, la clé de réglage qui l'éteint, les permissions
Tauri qu'elle exige, et ce qu'elle apporte à une note (composant, condition de
visibilité, props). Le host rend `apportsNote(FONCTIONNALITES, contexte)` : il
connaît la **forme** d'une contribution, jamais la liste.

Les six props de ports de `NoteVue` laissent place à une seule, `platform`,
dans laquelle chaque fonctionnalité puise ce dont elle a besoin.

Enfin, les règles de couches deviennent **un test** (`architecture.test.ts`) et
non une consigne : API Tauri cantonnées aux adaptateurs, domaine pur, aucun
import croisé entre fonctionnalités (une exception, déclarée dans le test : la
transcription réutilise la conversion audio), permissions déclarées réellement
accordées par les capacités.

## Conséquences

Acquis :

- une fonctionnalité se lit, se teste et se supprime d'un seul endroit ;
- ajouter une fonctionnalité, c'est un dossier et une ligne dans
  `features/index.ts` — le host ne bouge pas ;
- la liste `permissions` répond à « que gagne-t-on à désactiver ceci ? » sans
  lire l'adaptateur, et un test interdit qu'elle mente ;
- les règles d'architecture ne dépendent plus de la mémoire de qui écrit.

Coûts et limites assumés :

- **Deux conventions à connaître** au lieu d'une. La frontière est nette — « est-ce
  désactivable ? » — mais c'est une frontière de plus.
- **Trois fonctionnalités restent hors du registre** : diagrammes, blocs `hub`
  et capture rapide. Elles contribuent au rendu Markdown ou au niveau fenêtre,
  pas à une note ; les y forcer demanderait deux types d'emplacement de plus,
  pour un gain nul aujourd'hui.
- **`Settings.vue` écrit encore à la main** le bloc de chaque fonctionnalité.
  Le manifeste porte le libellé, la description et la clé d'activation, pas
  encore le schéma des réglages propres (modèles, langue, seuils).
- **Les greffons tiers restent hors de portée.** Charger du code externe
  demanderait une API stable et versionnée, un bac à sable et une politique de
  confiance. C'est un autre produit, et rien ne l'exige.

## Alternatives écartées

- **Tout en vertical slices.** Disperserait le noyau, qui n'a pas de
  fonctionnalités à séparer.
- **Ne rien changer.** Le coût se payait à chaque ajout, et l'interdiction
  d'importer Tauri hors des adaptateurs n'était vérifiée par rien.
- **Un système de greffons complet d'emblée.** Dix fois le travail pour un
  besoin qui n'existe pas en mono-utilisateur.
