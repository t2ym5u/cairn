# À tester

> Recette à faire par l'utilisateur : ce que l'agent n'a pas pu vérifier lui-même (appareil, rendu,
> compte réel, service externe). Suivi par git : rien de sensible. Une entrée `##` par recette,
> ajoutée en fin de fichier sans toucher aux autres. Identifiant `T-NN` jamais réutilisé.
> **Quand** : `▶ maintenant` · `📅 AAAA-MM-JJ` · `⏳ après : <condition>` (livraison, mise en
> production…) · `💤 sans échéance`. Le démarrage de session affiche les `▶`, les `📅` échus et
> les `⏳`. Validée : entrée retirée ; échouée : l'utilisateur note le résultat dessous.

## T-01 · 2026-12-31 · Démarrer avec Cairn sur le vrai coffre

- **Quand** : 📅 2027-01-04
- **Version** : 1.2.0 installée par Homebrew (`brew upgrade --cask cairn`)
- **Étapes** :
  1. **Mettre le coffre sous Git avant tout**, s'il ne l'est pas : `git init`, puis
     `git add` et un premier commit dans le dossier du coffre. Cairn écrit dans les
     notes ; Git permet de revenir en arrière.
  2. Lancer Cairn. Au premier lancement après installation ou mise à jour, macOS le
     bloque : Réglages Système → Confidentialité et sécurité → « Ouvrir quand même ».
  3. Écran d'accueil → « Ouvrir un coffre existant ». Cairn lit le coffre sans rien
     écrire et propose de typer certaines notes en sujets (ils arrivent en pause) ou
     en réunions. N'accepter que ce qui est juste.
  4. Régler la limite de sujets ouverts et la cadence de la revue (modifiables
     ensuite dans les réglages).
  5. Palette des commandes (⇧⌘P) → « Ajouter la méthode de travail au coffre » : la
     note « Méthode de travail » et le modèle de compte rendu, si le coffre n'a pas
     déjà le sien.
  6. Réactiver les sujets en cours, dans la limite. Pour chacun : échéance et critère
     de fin (les champs « À renseigner »).
  7. Créer les actions en cours, avec « Demandé par » quand quelqu'un les a confiées.
  8. Lundi soir ou vendredi : faire la revue (Revue), jusqu'au bout.
  9. Si TaskNotes est utilisé sur ce coffre : ouvrir une action créée par Cairn dans
     Obsidian, et une tâche TaskNotes dans Cairn ; noter tout champ qui ne passe pas.
- **Attendu** :
  - le coffre s'ouvre en quelques secondes (noter le temps s'il dépasse 5 s : c'est
    la lecture du disque, jamais mesurée sur un vrai coffre) ;
  - Obsidian ouvre toujours le coffre, et `git diff` ne montre que les changements
    voulus ;
  - le tableau de bord donne une couleur juste à chaque sujet (sinon, noter les seuils
    qui gênent : 14 jours avant échéance, attente de 14 jours, 30 jours sans
    mouvement) ;
  - Entretien : la liste des liens morts est crédible.
- **Déjà vérifié par l'agent** : 925 tests unitaires et 17 tests d'interface, sur les
  notes d'exemple dans le navigateur ; application native et coffre réel non vus.
