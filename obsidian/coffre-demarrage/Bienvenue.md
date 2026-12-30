# Bienvenue dans Cairn

Ce coffre est un coffre Obsidian ordinaire, avec le plugin **Cairn** déjà activé.
Tout ce qui est écrit ici reste du Markdown : rien n'est enfermé.

## Les quatre gestes

| Geste                                    | Où                                                                           |
| ---------------------------------------- | ---------------------------------------------------------------------------- |
| Créer un sujet, une action, une réunion… | bouton **⊞** à gauche, ou palette (⌘P) → « Cairn : nouvelle entité »         |
| Enregistrer une réunion                  | bouton **micro** à gauche — la transcription suit d'elle-même                |
| Extraire actions et décisions            | dans la note de réunion, palette → « Cairn : extraire actions et décisions » |
| Voir ce qui dérape                       | **Cairn** en bas à droite, dans la barre d'état                              |

Le tableau de bord est [[tableau-de-bord.base|ici]], et tout le reste est dans la
[[Visite guidée]].

## La limite de sujets

« Nouveau sujet » refuse au-delà de cinq sujets actifs (réglable) et propose
d'en mettre un en pause. Un sujet créé autrement — par l'explorateur, à la main —
n'est pas bloqué : il est **signalé** dans la barre d'état.

## Ce qu'il faut sur la machine

- **whisper.cpp** pour transcrire : `brew install whisper-cpp`, puis un modèle
  dans `~/.cache/whisper/ggml-tiny.bin` (ou un autre, à indiquer dans les réglages).
- **Deno** pour les cellules : `brew install deno`.
- **Ollama** pour extraire en local, ou une clé Claude rangée au Trousseau :
  `security add-generic-password -s personal-hub -a anthropic -w <clé>`.
- **BlackHole** pour capter le son d'une visio, en plus du micro.

Voir [[notes/cellules]] pour exécuter du code et lancer `open` ou `code` depuis une note,
et [[notes/requetes]] pour interroger le coffre depuis une note.
