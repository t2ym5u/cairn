# 0008. Transcription : whisper.cpp externe, conversion audio dans le webview

- **Statut** : accepté
- **Date** : 2026-10-21
- **Portée** : personal-hub

## Contexte

Transcrire les enregistrements de réunion en local, sans service externe
(ADR-0004 posait le service distant comme exception ; il s'avère inutile ici).

Deux contraintes se heurtent :

- `MediaRecorder` dans WKWebView ne produit que de l'**AAC en conteneur MP4** ;
- `whisper-cli` attend du **PCM 16 kHz mono**. Sa version 1.9.5 décode via
  miniaudio, ce qui couvre WAV, MP3 et FLAC — **mais pas l'AAC**.

Une conversion est donc indispensable.

## Options de conversion

| Option | Dépendance | Portabilité |
|---|---|---|
| API Web Audio dans le webview | aucune | suit le décodeur du webview |
| ffmpeg en sous-processus | binaire externe de plus | large |
| Décodeur en Rust | contraire à ADR-0005 | — |

ffmpeg est présent sur la machine de développement, ce qui rendait l'option
tentante. Elle a été écartée : ajouter une dépendance externe alors que le
webview sait déjà décoder l'AAC n'achète rien.

## Décision

**Conversion par l'API Web Audio.** `decodeAudioData` lit l'AAC comme l'Opus,
puis un `OfflineAudioContext` rééchantillonne à 16 kHz et replie en mono.
L'encodage WAV est écrit en TypeScript pur (`domain/wav.ts`), donc testable sans
navigateur.

Le repliement mono est une **moyenne des canaux**, pas une sélection : sur une
réunion, la voix locale et celle de la visio sont souvent sur des canaux
distincts, et n'en garder qu'un perdrait la moitié de la conversation.

**`whisper-cli` en binaire système**, comme Deno (ADR-0003). Le WAV est écrit à
un chemin fixe, ce qui permet de verrouiller les arguments autorisés :

```json
{"name": "whisper", "cmd": "whisper-cli", "args": [
  "-m", {"validator": "^/.+\\\\.bin$"},
  "-f", {"validator": "^/.+/transcription/entree\\\\.wav$"},
  "-l", {"validator": "^[a-z]{2}$"}
]}
```

**La sortie est analysée au fil de l'eau** plutôt que lue depuis un fichier JSON :
cela donne l'avancement pendant que la transcription tourne, déduit de
l'horodatage atteint rapporté à la durée de l'enregistrement.

**Le texte va dans le corps de la note**, sous un titre `## Transcription`, et
non dans le frontmatter : une heure de réunion n'a rien à faire dans des
métadonnées. Le champ `transcrit` ne porte que la date de production.

## Conséquences

- Aucune dépendance à ffmpeg, et aucun flux sortant : la contrainte « 100 %
  local » tient entièrement.
- **Le modèle n'est pas embarqué.** Son chemin est configurable, avec
  `~/.cache/whisper/ggml-tiny.bin` par défaut. Son absence produit un message
  explicite plutôt qu'un échec de `whisper-cli`. Pour le français,
  `ggml-large-v3-turbo` donne de bien meilleurs résultats que `tiny`, au prix
  d'environ 1,6 Go.
- Le format de sortie de `whisper-cli` est figé par un test portant sur une
  ligne réellement capturée en 1.9.5 : une évolution du format casserait ce test
  plutôt que de produire des transcriptions vides.
- Le chemin du WAV étant fixe, les transcriptions sont sérialisées.
- La diarisation reste hors périmètre (ADR-0003) : les segments n'ont pas de
  locuteur.
