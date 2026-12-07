# Reste à faire

Tenu à jour à chaque étape terminée. Dernière mise à jour : 07/12/2026.

## Lot 2 — demandes de Damien du 07/12/2026 (branche `dev/lot-2`)

Le contrat est posé et commité (`effort` d'un agent, pièces jointes d'un message, thème dans les
réglages). Chaque point est écrit par un sous-agent dans un dossier de travail Git à part
(`.claude/worktrees/<nom>`, branche `lot-2/<nom>`), puis relu, vérifié et fusionné dans
`dev/lot-2` par la session principale.

| N° | Demande | Branche | État |
|---|---|---|---|
| 1 | La modale d'import d'un projet déborde de son cadre | `lot-2/projets` | en cours |
| 2 | Envoyer des fichiers, des captures d'écran et des enregistrements vocaux | `lot-2/pieces` | en cours ; la voix attend un choix de Damien |
| 3 | À l'ouverture d'un projet, parler au chef d'équipe sans choisir d'agent | `lot-2/projets` | en cours |
| 4 | Page Équipe : voir les agents, régler leur modèle et leur effort | `lot-2/equipe` | en cours |
| 5 | Personnage de Damien : homme brun, coupe dégradée très courte | `lot-2/personnage` | en cours |
| 6 | Logo de l'application, barre de titre transparente | `lot-2/apparence` | en cours |
| 7 | Mode sombre | `lot-2/apparence` | en cours |
| 8 | Comparatif de quatre réglages d'agent, page `docs/comparatif-agents.html` | `lot-2/comparatif` | script en cours ; les mesures se lancent quand plus rien d'autre ne consomme l'abonnement |

## Fait et vérifié en vrai

Vérifié en rejouant un vrai tour d'agent dans l'application, sur un projet d'essai :

- Fil direct avec un agent : réponse au fil de l'eau, journal des actions, coût du tour.
- Accords : une suppression demandée par un agent arrive à l'utilisateur, le refus bloque la
  commande entière et l'agent ne contourne pas.
- Mission : le chef d'équipe confie une mission, l'agent la mène dans son fil, le compte rendu
  revient et le chef reprend la main.
- Salon : le chef donne la parole, les invités répondent, le chef conclut.
- Équipe : le chef crée un agent après l'accord de l'utilisateur sur la fiche (refus puis accord).
- Question d'un agent à un collègue (`demander_a_un_collegue`).
- Consommation, limites de l'abonnement et état du poste remontent au tableau de bord.
- Interface : accueil, fil direct, modales d'import et de nouveau fil, vue du bureau.

## En cours

- Écrans de la deuxième vague : salons, missions et demandes d'accord ; équipe, bases de
  données, réglages ; tableau de bord. **Interrompus le 04/12/2026** à la demande de Damien
  (consommation). Le travail inachevé est sur la branche `dev/vague-2-en-cours` : il ne compile
  pas (la modale « Nouveau salon » manque), rien n'y est vérifié ni relu. Sur `dev/lot-1`, ces
  cinq écrans sont des pages vides et les demandes d'accord ne s'affichent pas.
- Pour reprendre : repartir de `dev/vague-2-en-cours`, finir écran par écran, vérifier chacun
  par une capture, puis fusionner dans `dev/lot-1`.

## À faire

- Vérifier en vrai, faute de serveur sous la main : une connexion à un SQL Server, la lecture par
  un agent (`mcp__bases__lire`), le chiffrement du mot de passe par Windows sur un vrai compte.
- Reprise d'une conversation Claude Code existante dans un fil : écrite, pas rejouée en vrai.
- Dire à l'import d'un projet qu'il vaut acte de confiance : les réglages et les hooks du
  projet s'appliquent aux séances de travail.
- Premier installeur : `electron-builder`, binaire de Claude Code hors de l'archive `asar`
  (`pathToClaudeCodeExecutable`), icône de l'application.
- Dépôt distant (à décider par Damien : Gitea ou GitHub), puis revue de code avant le push.
- Fiche du projet dans le coffre, tableau Planka.

## Défauts connus

- Un agent supprimé laisse ses fils : ils restent lisibles mais refusent l'envoi.
- Retirer un projet n'émet pas d'événement : l'interface retire elle-même le projet et ses fils.
- Le journal des lectures de bases grandit sans limite et peut contenir des données lues par
  les agents : prévoir une purge.
- Un SQL Server ancien (TLS 1.0) peut refuser l'échange chiffré : décocher « Chiffrer l'échange ».
- Une séance de travail neuve charge environ 80 000 jetons de contexte (règles du poste et
  outils) : un premier message à un agent coûte l'équivalent de 0,30 à 0,70 $ au tarif de l'API.
- Le mode « tout sauf sensible » est un filet : il reconnaît les commandes courantes, pas toutes
  les façons de supprimer ou d'atteindre une base.
- Les connecteurs du compte Claude (MCP) sont coupés dans les séances des agents.
- Vitest échoue depuis Git Bash sur ce poste : lancer `npm test` depuis PowerShell.
