# 0012. Le code parle anglais, le coffre parle français

- **Statut** : accepté
- **Date** : 2026-10-21
- **Portée** : personal-hub

## Contexte

Le code était intégralement en français — identifiants, types, propriétés. Le
dépôt étant destiné à être publié, l'anglais s'impose pour tout ce qu'un
contributeur lit.

Mais une partie de ce vocabulaire **n'est pas du code** :

- les clés du frontmatter (`titre:`, `statut:`, `echeance:`) sont dans les
  fichiers Markdown de l'utilisateur, qu'Obsidian lit aussi (ADR-0001) ;
- les valeurs de `type:` (`projet`, `reunion`, `personne`) de même ;
- les clés des blocs ` ```hub ` et les variables `{{titre}}` des modèles sont
  **écrites à la main** par l'utilisateur dans ses notes ;
- les textes d'interface s'adressent à un utilisateur francophone.

Traduire ces quatre familles casserait les notes existantes, ou l'application.

## Décision

**Une frontière explicite, et une seule.**

| Domaine | Langue |
|---|---|
| Identifiants, types, propriétés, fichiers | anglais |
| Clés et valeurs du frontmatter | **français** |
| Syntaxe des blocs `hub` et variables de modèle | **français** |
| Textes d'interface, tests, documentation | **français** |

La traduction tient dans `domain/frontmatter.ts` : deux tables, `VERS_DISQUE`
et `VERS_CODE`, plus leur équivalent pour les jalons. Un champ ajouté ailleurs
sans entrée ici serait écrit en anglais dans le coffre.

## Une collision révélée au passage

`Decision` portait déjà un champ `contexte` — le contexte d'une décision, au
sens ADR. Le domaine de travail ajouté sur toutes les entités portait le même
nom : **le filtre lisait le contexte ADR d'une décision comme son domaine**.

Renommé `area` dans le code, `domaine:` sur le disque. La collision existait
aussi dans le YAML, donc les deux côtés devaient changer.

## Conséquences

- `app/README.md` porte la règle : **tout champ nouveau doit avoir son entrée
  dans la table de traduction**.
- Les **commentaires et les noms de fichiers restent en français** — c'est une
  dette assumée, pas un oubli, consignée dans la ROADMAP.
- Les tests ont attrapé six fuites de l'anglais vers le disque ou l'interface
  que la compilation ne voyait pas : variables de modèle non substituées,
  « (sans title) », libellé `due` affiché à l'utilisateur. La couverture du
  domaine a payé ici plus qu'ailleurs.

## Sur l'outillage

`outils/renommer.py` fait le remplacement en épargnant chaînes et commentaires.
Trois pièges ont coûté une reprise complète, et méritent d'être notés pour la
prochaine fois :

1. **Les apostrophes des commentaires français** (`n'est`, `l'application`)
   étaient prises pour des délimiteurs de chaîne et avalaient le code suivant.
   Commentaires et chaînes doivent être reconnus dans **une seule alternance**
   ordonnée, pas en deux passes.
2. Dans un `.vue`, un attribut `:class="…"` **contient du code**, et le **nom**
   d'un attribut lié (`:content=`) est un identifiant.
3. `<template>` **s'imbrique** : le découpage par appariement s'arrêtait au
   premier `</template>`. Il faut procéder par soustraction des blocs
   `<script>` et `<style>`.
