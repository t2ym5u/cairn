# ROADMAP

Ce qui vient, ce qui est écarté, et pourquoi. Les décisions déjà prises vivent
dans `ADR/` — ce document ne recense que ce qui reste ouvert.

---

## Prochain

### Recherche sémantique

Le réglage existe et **ne fait rien** : `chercherSemantique` lève une erreur et
aucun composant ne l'appelle. Soit on câble les embeddings Ollama et le cosinus
en TypeScript (la décision est prise, ADR-0005), soit on retire la bascule.
Promettre une fonctionnalité absente est pire que son absence.

---

## Plus tard

- **Affichage des images dans l'éditeur par blocs.** Elles s'affichent dans
  l'aperçu ; en mode Édition, Milkdown ne connaît pas le préfixe du coffre.
  Correctif du même ordre que ceux de `ui/milkdown/`.
- **Rafraîchissement automatique des calendriers.** Aujourd'hui au démarrage et
  au changement de réglage ; une période serait plus naturelle.
- **Diarisation** des transcriptions — qui a dit quoi. `sherpa-onnx` la gère,
  écartée de la v1 (ADR-0003).
- **Jalons éditables.** Structure imbriquée, aucun contrôle simple ne la
  couvre ; ils se modifient dans l'éditeur Markdown.
- **Journal d'audit** — qui a fait quoi et quand. Peu utile en mono-utilisateur,
  mais c'est ce qui permettrait de reconstruire une chronologie.

---

## Écarté, et pourquoi

Ces points ont été instruits et refusés. Les rouvrir demande un fait nouveau.

| Sujet | Raison |
|---|---|
| **Excalidraw intégré** | React-only. Embarquer React dans une application Vue rendrait le projet bi-framework (ADR-0007). Les schémas s'ouvrent dans leur application native. |
| **Notifications système** | Une application fermée ne peut rien notifier, et quand elle est ouverte le résumé du jour est déjà sous les yeux. Y arriver supposerait un agent de fond permanent — un autre produit (ADR-0011). |
| **OAuth Google / Microsoft** | Un secret client ne peut pas rester secret dans une application locale, et Microsoft professionnel exige un consentement d'administrateur. L'abonnement iCal donne 90 % de la valeur pour une fraction du travail. |
| **`sqlite-vec`** | `plugin-sql` n'expose pas le chargement d'extensions ; l'utiliser imposerait d'écrire du Rust (ADR-0005). Remplacé par un cosinus en TypeScript, suffisant à l'échelle d'un coffre personnel. |
| **ffmpeg** | Le webview sait déjà décoder l'AAC. Ajouter une dépendance externe n'achetait rien (ADR-0008). |
| **Mode web** | Un navigateur ne peut ni ouvrir un document natif, ni capter le son système, ni lire le coffre. La couture est préservée, la conception n'est pas tordue pour autant (ADR-0002). |

---

## Isolation des fonctionnalités

Le code est organisé **par couche technique** — `domain/`, `ports/`,
`adapters/`, `ui/` — et non par fonctionnalité. La couche de ports isole
l'application de Tauri ; elle n'isole pas les fonctionnalités entre elles.

Mesure : la transcription touche **22 fichiers**. Extraire une fonctionnalité,
a fortiori en faire un greffon tiers, n'est pas possible en l'état.

Ce qu'il faudrait, par ordre de coût croissant :

1. **Dossiers par fonctionnalité** — `features/transcription/{domaine,port,adaptateur,ui}.ts`,
   chacun exportant un objet unique. Refactorisation mécanique, sans changement
   de comportement.
2. **Registre de contributions** — chaque fonctionnalité déclare ce qu'elle
   apporte : son port, son schéma de réglages, ses emplacements d'interface,
   ses permissions Tauri. `NoteVue` rend les contributions enregistrées au lieu
   de citer `<Transcription>` en dur.
3. **Greffons tiers** — chargement de code externe. Demande en plus une API
   stable et versionnée, un bac à sable, et une politique de confiance. C'est
   un autre produit.

Les étapes 1 et 2 ont de la valeur **même sans store** : elles rendent chaque
fonctionnalité compréhensible et supprimable isolément.

## Dettes à surveiller

- **Commentaires et noms de fichiers encore en français.** Les identifiants sont
  passés en anglais (ADR-0012), pas le reste. Un dépôt mi-anglais mi-français
  est le pire des deux mondes pour qui le reprend : à terminer.

- **Un `.drawio` ou `.excalidraw` ne se prévisualise pas.** Leur export SVG ou
  PNG s'affiche, lui. Convention : garder la source à côté de son export,
  afficher l'export, ouvrir la source dans son application native d'un clic.

- **Hôtes de calendrier énumérés.** Seuls Google et Outlook sont autorisés dans
  les capacités Tauri. Ouvrir le plugin HTTP à tout le web annulerait la
  protection qui empêche une dépendance compromise d'exfiltrer la clé d'API.
  Un autre fournisseur demande donc une recompilation — c'est le prix assumé.
- **Aucun test sur les adaptateurs Tauri.** `SqliteIndex` et `TauriVault` ne
  sont pas testés : ils exigent un contexte Tauri. Le domaine, lui, est couvert.
- **Pas de tests d'interface.** Seuls le domaine et les correctifs Milkdown le
  sont.
- **Transcriptions et exécutions sérialisées.** Le chemin de fichier étant figé
  pour verrouiller les arguments, deux opérations ne peuvent pas tourner en
  parallèle. Acceptable en mono-utilisateur.
