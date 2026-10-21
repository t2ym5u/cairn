# 0004. Extraction des actions et décisions : deux implémentations derrière un port

- **Statut** : accepté — mis en œuvre le 21/10/2026
- **Date** : 2026-10-21
- **Portée** : personal-hub

## Contexte

Transformer une transcription de réunion en actions et décisions structurées
demande un LLM. La contrainte produit est « 100 % local », mais c'est le seul
point du système où ce choix coûte en qualité : les petits modèles locaux sont
nettement moins fiables pour extraire des actions structurées d'une transcription
française bruitée, avec coupures de parole et vocabulaire métier.

## Options envisagées

| Option | Local | Qualité attendue | Flux sortant |
|---|---|---|---|
| Ollama en local | oui | moyenne, à mesurer | aucun |
| API Claude | non | élevée | contenu de réunion |
| Choix figé à la compilation | — | — | — |

## Décision

Un port `ExtractorPort` avec deux implémentations, `OllamaExtractor` et
`ClaudeExtractor`, sélectionnables au runtime.

**L'interface vit côté TypeScript**, conformément à ADR-0005. Décision révisée le
même jour : la version initiale plaçait le port côté Rust pour écarter la clé
d'API du webview. L'utilisateur a choisi le tout-TypeScript en connaissance de
cause, la clé étant alors sécurisée par les mesures ci-dessous plutôt que par
l'isolation du webview.

Les appels sortants passent par `plugin-http`, dont le client HTTP vit côté Rust :
pas de CORS, et la destination est contrainte par les capacités Tauri.

## Conséquences

- Le choix reste réversible et comparable sur les propres transcriptions de
  l'utilisateur, au lieu d'être tranché à l'aveugle.
- L'implémentation Claude est le **seul flux sortant** de l'application. Elle est
  désactivée par défaut et doit faire l'objet d'un consentement explicite, le
  contenu de réunion étant potentiellement sensible.

### Mise en œuvre

| Moteur | Appel | Sortie structurée |
|---|---|---|
| Ollama | `POST localhost:11434/api/chat` | champ `format` : schéma JSON dérivé du Zod |
| Claude | SDK officiel, `client.beta.messages.parse` | `betaZodOutputFormat` sur le même schéma Zod |

**Le même schéma Zod sert aux deux**, comme contrainte de sortie côté Claude et
comme validation côté Ollama : un petit modèle local produit souvent du JSON
approximatif, et un échec net vaut mieux qu'une action inventée.

Modèle Claude : `claude-opus-5`, pensée adaptative. Le **repli serveur** est
activé (`fallbacks: "default"`, bêta `server-side-fallback-2026-07-01`) : une
transcription de réunion peut déclencher un classificateur de sécurité, et un
refus laisserait l'utilisateur sans résultat. Un refus résiduel est signalé
explicitement, avec rappel que le moteur local reste disponible.

Le SDK officiel reçoit le `fetch` de `plugin-http` : la requête part donc du
client HTTP Rust, pas du webview — pas de CORS, et la destination reste
contrainte par les capacités.

### Protection de la clé d'API

Le modèle de menace d'une clé dans le front — une application servie à des
utilisateurs inconnus — ne s'applique pas ici : l'application tourne sur la
machine de l'utilisateur, avec sa propre clé. Qui peut ouvrir les devtools a
déjà son compte système.

**Le risque réel est que le coffre est versionné en Git.** Une clé écrite dans un
fichier de configuration mal placé part dans un commit.

Mesures retenues :

1. **Trousseau macOS**, lu via `security find-generic-password` à travers
   `plugin-shell`, dont les arguments sont figés dans les capacités. Jamais dans
   localStorage, jamais dans un fichier, jamais dans le coffre.
   À créer une fois :
   `security add-generic-password -s personal-hub -a anthropic -w <clé>`
2. **Capacités Tauri v2** : `plugin-http` restreint à `api.anthropic.com` et
   `localhost:11434`. Restriction appliquée par le cœur Rust, **hors du webview**,
   donc non contournable depuis le front. C'est la protection principale : une
   dépendance npm compromise n'a aucune destination joignable pour exfiltrer.
3. **CSP verrouillée**, devtools désactivés en build release (défaut Tauri).

**Risque résiduel accepté par l'utilisateur** : une dépendance malveillante
pourrait consommer la clé contre l'API Claude elle-même. Jugé acceptable pour un
outil local mono-utilisateur.
- Ollama est installé sur la machine cible mais n'était pas lancé lors de la
  vérification du 21/10/2026 : à démarrer avant tout test.
- Un jeu de transcriptions de référence sera nécessaire pour comparer honnêtement
  les deux moteurs.
