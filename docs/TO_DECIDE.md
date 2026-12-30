# À décider

> Choix qui attendent l'utilisateur. Suivi par git : rien de sensible (client, secret, données
> personnelles). Une entrée `##` par choix, ajoutée en fin de fichier sans toucher aux autres.
> Identifiant `D-NN` jamais réutilisé (suivant du plus grand, `git log -p` si le fichier est vide).
> **Quand** : `▶ maintenant` · `📅 AAAA-MM-JJ` (à partir de cette date) · `⏳ après : <condition>`
> · `💤 sans échéance`. Le démarrage de session affiche les `▶`, les `📅` échus et les `⏳` ;
> l'agent vérifie les conditions et dit à l'utilisateur ce qui est devenu faisable.
> Tranché : la décision part dans la spec ou les docs concernées, l'entrée est retirée.

## D-01 · 2026-12-30 · L'application Cairn devient-elle la base d'un outil à sa marque ?

- **Quand** : 💤 sans échéance
- **Chantier** : cairn — ADR-0019 éventuel, qui remplacerait ADR-0018
- **Contexte** : le 2026-12-30, l'utilisateur a demandé un outil Markdown à la
  fois Obsidian et VS Code, à son identité, qui accueillerait Gantt Live,
  Architexte et Archipel. L'application Cairn (Tauri, CodeMirror, Milkdown,
  contrat des fonctionnalités d'ADR-0017) est déjà cette coquille ; mais
  ADR-0018 l'a mise en fin de vie le 2026-11-02, parce que l'utilisateur
  refusait de porter la charge d'un éditeur maison.
- **Options** : 1. Revenir à l'application : sortir de Cairn une base générique
  (coffre, éditeurs, onglets, palette, contrat) dont Cairn, Gantt Live et
  Architexte seraient des modules, Archipel un panneau sur son API ; l'éditeur
  redevient notre dette, et la section « Suspendu à l'ADR-0019 » de la ROADMAP
  redevient du travail · 2. Rester sur ADR-0018 : Cairn, Gantt Live et
  Architexte restent des plugins Obsidian, l'identité commune passe par une
  charte graphique et un style de plugins partagés ; l'application est retirée
  une fois le code commun sorti en paquet.
- **Recommandation** : 2, tant que la charge de l'éditeur reste refusée — c'est
  elle qui a fait ADR-0018, et rien n'a changé de ce côté. 1 seulement si
  l'identité propre compte plus que ce coût.
- **Bloqué en attendant** : la réécriture de la page publique si l'option 1 est
  retenue ; l'étape 5 d'ADR-0018 (retrait de l'application) si l'option 2 l'est.
