# 0011. Vues temporelles, et capture rapide en seconde fenêtre

- **Statut** : remplacé par ADR-0018
- **Date** : 2026-10-21
- **Portée** : personal-hub

## Contexte

L'application savait **compter** — actions ouvertes, projets dormants — mais pas
**situer**. Aucun endroit ne montrait la semaine qui vient, aucune vue ne
rendait les décisions consultables, et rien ne revenait jamais vers
l'utilisateur : tout était strictement passif.

Par ailleurs, un outil de notes qu'il faut ouvrir pour y jeter une idée est un
outil qu'on contourne.

## Décisions

**Trois vues temporelles**, toutes bâties sur des fonctions pures de
`domain/agenda.ts` :

- **Agenda** — actions ouvertes et réunions par tranche (en retard,
  aujourd'hui, cette semaine, plus tard, sans échéance). Les actions closes en
  sont absentes : l'agenda sert à savoir quoi faire, pas à relire ce qui est
  fait. Une réunion passée n'y figure pas non plus — elle a eu lieu, elle n'est
  pas « en retard ».
- **Décisions** — journal chronologique, filtrable par projet. C'est ce qu'on
  cherche six mois plus tard, et ce qu'un dossier de notes libres ne rend pas.
- **Résumé** — en tête du tableau de bord. Un signal n'apparaît que s'il porte
  sur au moins un élément : un résumé vide vaut mieux qu'une liste de zéros. Et
  le résumé se tait entièrement sur un coffre sans projet, pour ne pas faire du
  bruit avant que quoi que ce soit soit structuré.

**Sélection vers action** — une barre flottante sur un passage sélectionné crée
une action qui en hérite le projet et renvoie vers sa source. C'est le circuit
le plus fréquent : une action naît en lisant quelque chose.

**Capture rapide en seconde fenêtre.** La fenêtre `capture` est déclarée dans
`tauri.conf.json`, créée **masquée au démarrage** plutôt qu'à la demande : son
apparition doit être instantanée. Les deux fenêtres partagent le même bundle et
`main.ts` choisit l'application à monter d'après un paramètre d'URL.

Le raccourci global passe par un **port** (`CapturePort`) comme le reste :
l'application ne parle pas à Tauri directement (ADR-0002), même pour un
raccourci.

## Un bug que les tests ont trouvé

L'arithmétique de dates était écrite en millisecondes. Le 25 octobre 2026 étant
un changement d'heure, `aujourd'hui + 7 × 86 400 000 ms` tombait **un jour trop
tôt** : des échéances basculaient dans la mauvaise tranche deux fois par an,
silencieusement.

Les décalages de jours passent désormais par `Date.setDate()`, dans
`domain/agenda.ts` comme dans le flux hebdomadaire de `domain/kpi.ts`.

**Règle qui en découle : aucune arithmétique de calendrier en millisecondes.**
Les durées (un âge en jours) restent acceptables ; les bornes de jour ou de
semaine, non.

## Conséquences

- Les captures atterrissent dans `inbox/` avec le tag `capture`. Elles
  apparaissent donc dans l'indicateur « notes orphelines » — c'est voulu : une
  capture est une chose à trier.
- La fenêtre de capture a son propre contexte Vue et recharge les réglages pour
  en hériter le thème.
- Le raccourci par défaut est `CommandOrControl+Shift+Space`, modifiable. Une
  combinaison déjà prise par le système produit un message, pas un plantage.
- Un projet peut porter un champ `depot` et s'ouvrir dans un éditeur de code.
  On passe par le **schéma d'URL** (`vscode://file/...`) plutôt que par le
  binaire `code` : cela fonctionne dès que l'application est installée, sans
  dépendre du PATH ni d'une permission d'exécution supplémentaire.
- Notification du système d'exploitation **non retenue** : une application
  fermée ne peut rien notifier, et quand elle est ouverte le résumé est déjà là.
