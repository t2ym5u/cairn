# À décider

> Choix qui attendent l'utilisateur. Suivi par git : rien de sensible (client, secret, données
> personnelles). Une entrée `##` par choix, ajoutée en fin de fichier sans toucher aux autres.
> Identifiant `D-NN` jamais réutilisé (suivant du plus grand, `git log -p` si le fichier est vide).
> **Quand** : `▶ maintenant` · `📅 AAAA-MM-JJ` (à partir de cette date) · `⏳ après : <condition>`
> · `💤 sans échéance`. Le démarrage de session affiche les `▶`, les `📅` échus et les `⏳` ;
> l'agent vérifie les conditions et dit à l'utilisateur ce qui est devenu faisable.
> Tranché : la décision part dans la spec ou les docs concernées, l'entrée est retirée.

## D-02 · 2026-12-30 · L'application devient-elle une base générique pour d'autres outils ?

- **Quand** : 💤 sans échéance
- **Chantier** : cairn, avec Gantt Live, Architexte et Archipel
- **Contexte** : ADR-0019 a remis l'application au premier plan (D-01 tranchée
  le 2026-12-30). La demande d'origine allait plus loin : une coquille à son
  identité dont Cairn, Gantt Live et Architexte seraient des modules, Archipel
  un panneau qui interroge son API. ADR-0013 sépare déjà le noyau des
  fonctionnalités, et le contrat d'ADR-0017 (blocs de code, fenêtre, réglages,
  commandes) est l'emplacement où ces composants viendraient se poser.
- **Options** : 1. Extraire une base générique (coffre, éditeurs, onglets,
  palette, contrat) et faire de Cairn un module parmi d'autres : un ADR, un
  déménagement du noyau, et une identité commune à tous les outils · 2. Garder
  Cairn tel quel et y ajouter Gantt Live et Architexte comme fonctionnalités de
  Cairn, par le contrat existant : moins de travail, mais tout vit sous le nom
  Cairn · 3. Ne rien intégrer : chaque outil garde sa forme.
- **Recommandation** : 2 d'abord, pour éprouver le contrat avec un vrai
  composant extérieur (Gantt Live dans un bloc ` ```gantt `) ; 1 seulement si
  un deuxième outil s'y installe bien.
- **Bloqué en attendant** : rien.
