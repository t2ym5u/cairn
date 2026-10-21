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

### Multi-langue

Possible, et le terrain est déjà déblayé — à condition de ne pas traduire la
mauvaise chose. Il y a **quatre surfaces en français**, et une seule doit suivre
la langue de l'utilisateur :

| Surface | Traduisible ? | Pourquoi |
|---|---|---|
| Textes de l'interface | **Oui** | C'est ce que le multi-langue veut dire. ~700 chaînes, aujourd'hui en dur dans les `.vue`. |
| Clés de frontmatter (`titre`, `statut`, `domaine`) | **Non** | C'est le format de fichier. Les traduire par utilisateur rendrait les coffres non portables et casserait la compatibilité Obsidian (ADR-0001). |
| Valeurs de champs (`actif`, `a-faire`) | **Non** | Même raison : elles sont indexées, requêtées et comparées. |
| Grammaire de recherche et blocs ```hub | **Alias seulement** | Elle est tapée par l'utilisateur *et stockée dans ses notes*. Traduire casserait les notes existantes ; ajouter des alias anglais ne casse rien. |

Autrement dit : **l'interface se traduit, le format ne se traduit pas.** Un
coffre français s'ouvre dans une interface anglaise et inversement.

Le travail préparatoire est déjà fait : `domain/frontmatter.ts` est le seul
endroit où le format est décidé, et `domain/display.ts` empêche déjà un nom de
champ du code d'atteindre l'interface. Reste l'extraction des chaînes — gros,
mécanique, et vérifiable par un test qui refuse une chaîne littérale dans un
gabarit, sur le modèle de `architecture.test.ts`.

### Recherche sémantique

Voir « Prochain ».

### Greffons tiers

Troisième étape de l'isolation, voir plus bas.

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

**Étapes 1 et 2 faites.** Le code est organisé par fonctionnalité sous
`src/features/`, et le host rend un registre au lieu de citer les composants.

1. ~~**Dossiers par fonctionnalité**~~ — fait. Neuf fonctionnalités portent
   leur domaine, leurs adaptateurs et leur interface côte à côte.
2. ~~**Registre de contributions**~~ — fait. `features/types.ts` définit ce
   qu'une fonctionnalité déclare, `features/index.ts` les recense, et
   `NoteVue` rend `apportsNote(FONCTIONNALITES, contexte)`. Les règles de
   couches sont vérifiées par `architecture.test.ts`.
3. **Greffons tiers** — chargement de code externe. Demande en plus une API
   stable et versionnée, un bac à sable, et une politique de confiance. C'est
   un autre produit, et rien ne l'exige aujourd'hui.

Ce qui reste du chantier, et qui a de la valeur sans aller jusqu'aux greffons :

- **Réglages déclarés par la fonctionnalité.** `Settings.vue` écrit encore à la
  main le bloc de chaque fonctionnalité. Le manifeste porte déjà `label`,
  `description` et `reglage` ; il lui manque le schéma de ses réglages propres
  (modèles, langue, seuils) pour que le panneau se rende tout seul.
- **Trois fonctionnalités sans manifeste** — diagrammes, blocs `hub` et capture
  rapide. Elles contribuent ailleurs que dans une note : au rendu Markdown pour
  les deux premières, au niveau fenêtre pour la troisième. Leur donner une place
  dans le registre demande deux types d'emplacement de plus.

## Dettes à surveiller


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
