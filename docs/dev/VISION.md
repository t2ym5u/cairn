# Vision du produit

Ce que Cairn doit être, et ce qu'il ne sera pas. Les décisions détaillées vivent dans
`ADR/` ; l'état du code, dans `CHANGELOG.md` et `git log`.

## Le problème

Obsidian devient un fourre-tout. Ce n'est pas une mauvaise utilisation : il est
délibérément non-opinionné, il fournit des fichiers Markdown et des liens, et attend
que l'utilisateur apporte la structure. Les méthodes qu'on empile par-dessus (PARA,
Zettelkasten, LYT) s'effondrent avec le temps parce que rien ne les fait respecter.

La demande d'indicateurs le prouve : on ne calcule pas un avancement à partir de texte
libre. Il faut des **entités typées avec des champs obligatoires**.

**Le parti pris : la structure est portée par le modèle de données, pas par la
discipline de l'utilisateur.**

## Périmètre

Dans le périmètre :

- lister et suivre ses actions ;
- comptes rendus de réunion, avec enregistrement et transcription ;
- organiser ses notes, les lier et naviguer entre elles ;
- indicateurs : avancement des sujets, listes, tris ;
- exécuter du TypeScript et du JavaScript depuis une note ;
- ouvrir un document externe dans son application native.

Les deux derniers viennent d'un essai sous Jupyter, qui frottait parce qu'il est
*code-first* alors que le besoin est *notes-first*, et qu'il n'a aucune notion de
projet, d'action ou de décision.

Hors périmètre, définitivement : le multi-utilisateur, le collaboratif et le partagé ;
SSO, droits fins, multi-tenance, haute disponibilité ; toute infrastructure serveur.

## Contraintes

- **100 % local** : pas de serveur, pas de compte, pas de synchronisation cloud.
- **Application lourde, en Tauri**, plutôt qu'une application navigateur.
- macOS sur Apple Silicon comme cible principale.
- Un seul utilisateur, aucune authentification.
- Exception admise : un service externe *si nécessaire*. En pratique, seule
  l'extraction peut passer par l'API Claude, en option ; la transcription reste locale
  (whisper.cpp).

## Le coffre reste du Markdown

La vérité est un dossier de fichiers **Markdown avec frontmatter YAML**, versionné en
Git (ADR-0001). Obsidian continue d'ouvrir le coffre, les notes survivent à
l'application, le frontmatter suffit à porter des entités typées, et l'index se
reconstruit à tout moment.

Ce que Cairn apporte par-dessus : le **schéma imposé** à la saisie, la capture audio,
et les vues calculées.

## Modèle de données

| Entité | Champs structurants |
| --- | --- |
| Sujet (`projet`) | statut (actif, en pause, terminé, abandonné), échéance, jalons |
| Action | sujet, statut, échéance, origine (réunion, note, manuel) |
| Réunion | date, participants, sujets, audio, transcription, compte rendu |
| Décision | date, sujet, contexte, choix retenu, conséquences |
| Note | libre, rattachable à un sujet |
| Personne | participants des réunions |

Six types fermés : un système de types que l'utilisateur entretiendrait lui-même
serait le fourre-tout qu'ADR-0014 a fui. `Décision` reprend la structure d'un ADR.

## Indicateurs

Ce qui est réellement calculable, et utile :

- actions ouvertes et fermées par semaine, âge des actions ouvertes ;
- **actions sans échéance** — signal direct d'éparpillement ;
- **sujets sans activité depuis N jours** — les sujets qui dorment ;
- **notes non rattachées à un sujet** — mesure directe du fourre-tout ;
- décisions par sujet, délai entre évocation et décision ;
- réunions par semaine, actions générées par réunion ;
- avancement par sujet : actions terminées sur total, ou jalons franchis.

## Le critère pour toute évolution

**Répond-elle à une question qu'on se pose devant ses notes ?** « À faire
maintenant » en est une ; un nouveau type de bloc, rarement. Chaque heure passée à
faire de Cairn un meilleur éditeur est une heure qui ne sert pas le parti pris.

## Points ouverts

- Ollama ou API Claude **par défaut** pour l'extraction : les deux coexistent
  (ADR-0004), l'écart de qualité reste à mesurer sur de vraies transcriptions.
- Une base générique pour d'autres outils (Gantt Live, Architexte) :
  `docs/TO_DECIDE.md`, D-02.
