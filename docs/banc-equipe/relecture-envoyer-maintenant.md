# Relecture à l'aveugle : « Envoyer maintenant », passe 1 (10/12/2026)

Deux écarts anonymes, relus par un agent Opus sans savoir qui les avait écrits. Les deux
passaient tous les juges automatiques ; la question était la maintenabilité.

| Version | Variante (révélée après) | Note | Coût de la tâche |
|---|---|---|---|
| 1 | `sonnet-high` (chef sur Sonnet) | 6/10 | 2,65 $ |
| 2 | `opus-high` (chef sur Opus) | 7/10 | 5,80 $ |

Verdict du relecteur : garder la version 2 ; écart net sur le fond, mince sur la forme.

**Version 1 (Sonnet)** : état du tour en double (`remises` à côté de `toursEnCours`) ;
`redigerTour` passe de 35 à 80 lignes, avec la logique de lecture écrite sur place ; fermeture
de l'entrée à deux endroits. Bons points : découpage des réponses resté dans `conduite`,
`seance` touchée seulement quand une entrée est fournie, pièces bien rangées, composant `Button`
du projet. Défauts probables : fausse notification « terminé » pendant que l'agent travaille ;
bulle vide dans le fil ; double réponse possible à un questionnaire ; message invisible entre
sa remise et sa lecture.

**Version 2 (Opus)** : un seul état par tour (`TourEnCours`), fonctions nommées, file intacte en
cas d'échec, effets de bord traités (bulle vide retirée, message remis visible jusqu'à sa
lecture, réponse en file comptée). Moins bien : le découpage du texte descend dans `seance`
(le sens de `ResultatTour.texte` change pour tous), tout passe par le flux alors que la demande
ne l'exigeait pas, pièces sous deux formes (`pieces` et `piecesRangees?`), bruit sans rapport,
bouton fait à la main. Défauts probables : compte rendu de mission tronqué si l'on envoie
maintenant pendant une mission ; fichiers orphelins si un message non lu est ensuite retiré.

Tests équivalents : `EntreeDuTour`, `identifiantsLus` et la règle de retour en tête de file ;
aucune des deux ne teste le découpage des réponses, où sont les défauts.
