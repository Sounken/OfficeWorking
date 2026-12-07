# Reste à faire

Tenu à jour à chaque étape terminée. Dernière mise à jour : 07/12/2026.

## Lot 2 — demandes de Damien du 07/12/2026 (branche `dev/lot-2`)

Écrit par des sous-agents, relu, vérifié par capture et fusionné dans `dev/lot-2`.

| N° | Demande | État |
|---|---|---|
| 1 | La modale d'import d'un projet déborde de son cadre | fait, vérifié par capture |
| 2 | Envoyer des fichiers et des captures d'écran | fait, vérifié par un vrai envoi ; la voix est abandonnée (décision de Damien) |
| 3 | À l'ouverture d'un projet, parler au chef d'équipe sans choisir d'agent | fait, vérifié par scénario |
| 4 | Page Équipe : voir les agents, régler leur modèle et leur effort | fait, vérifié par scénario ; la fiche se modifie, un agent se crée et se supprime |
| 5 | Personnage de Damien : homme brun, coupe dégradée très courte | fait, vérifié par capture |
| 6 | Logo de l'application, barre de titre transparente | fait ; boutons Windows, déplacement de la fenêtre et icône de la barre des tâches à voir en vrai |
| 7 | Mode sombre (palette Gruvbox dark soft) | fait, vérifié par capture ; le changement de thème au clic est à voir en vrai |
| 8 | Comparatif de quatre réglages d'agent | fait : `docs/comparatif-agents.html`, 12 séances réelles sur trois tâches, dont une interface HTML relue à l'aveugle ; banc dans `scripts/comparatif/` |

Reste de ce lot :

- Voir en vrai, application lancée : les trois boutons Windows sur la barre transparente, le
  déplacement de la fenêtre, l'icône, le passage clair / sombre, un glisser-déposer depuis
  l'Explorateur, une capture Win+Maj+S collée.
- Comparatif : les tests et les contrôles ne départagent pas (les quatre réglages réussissent
  tout) ; seule la relecture du code de l'interface sépare, et elle n'a été faite qu'une fois.
  Pour un classement sûr : refaire la relecture deux ou trois fois, ou ajouter une tâche plus
  dure (plusieurs fichiers, consigne floue). La relecture n'est pas dans le lanceur.
- Le script qui produit les icônes depuis `resources/logo.svg` n'est pas dans le dépôt.
- Fusionner `dev/lot-2` dans `dev/lot-1` quand Damien a vu l'application.

## Lot 3 — demandes de Damien du 07/12/2026, après le comparatif

| N° | Demande | État |
|---|---|---|
| 1 | Hugo et Léa en Sonnet, effort élevé pour tous (essai) | fait dans l'équipe de départ ; l'équipe installée se règle dans la page Équipe |
| 2 | Retirer le rappel des raccourcis sous la saisie | fait |
| 3 | Vue du bureau en incrustation pendant qu'on navigue ailleurs | fait et fusionné, vérifié par capture ; le glisser à la vraie souris et la continuité de la simulation (agents en mouvement) sont à voir en vrai |
| 4 | Mobilier du bureau tiré d'un pack d'images libre (CC0) | fait en partie et fusionné : tables, chaises de réunion, cuisine et meubles bas viennent du pack Kenney « Roguelike Indoor » (CC0) ; bureaux, écrans, chaises à roulettes, canapé et le reste restent dessinés par le code, faute de pack CC0 de bureau dans cet angle de vue |
| 5 | Épingler l'application à la barre des tâches (aujourd'hui, c'est Electron qui s'épingle) | en cours : il faut la version installée (`npm run build:win`, installeur dans `dist/`) ; lancée par `npm run dev`, c'est toujours Electron |
| 6 | Plan du bureau à la façon de l'open space de The Office | fait et fusionné, vérifié par capture (page, miniature, réunion) : accueil, bureau du directeur, salle de réunion, trois îlots, comptabilité, cuisine, salle de pause, annexe ; 18 postes ; ni nom ni logo de la série |

Reste de ce lot :

- Voir en vrai : le glisser de l'incrustation à la souris, les déplacements des agents dans le
  nouveau plan (vérifiés par les tests seulement), l'épinglage de la version installée.
- Le plan plus large s'affiche à une échelle non entière dans la fenêtre par défaut (pixels un
  peu moins nets) : choix du sous-agent pour occuper la place, à confirmer par Damien.
- Mobilier de bureau en images : aucun pack CC0 ne convient ; il faudrait accepter un pack avec
  citation de l'auteur ou hors du dépôt.

## Lot 4 — demandes de Damien du 07/12/2026, après le premier plan façon The Office

| N° | Demande | État |
|---|---|---|
| 1 | Redimensionner l'incrustation du bureau | en cours, branche `lot-4/figures` (copie de travail `.claude/worktrees/figures`) |
| 2 | Disposition fidèle au plan de la série : accueil à l'entrée, agents répartis par zone | en cours, branche `lot-4/plan-fidele` (copie de travail `.claude/worktrees/plan-fidele`) |
| 3 | Agents nommés Dwight, Jim, Pam, Kelly, Kevin, avec leurs personnages en pixel | fiches de l'équipe de départ renommées ; personnages en cours, branche `lot-4/figures` |

Pour reprendre : relire chaque branche, la vérifier par capture, la fusionner dans `dev/lot-2`
(le lien entre les deux est `src/renderer/src/bureau/figures.ts`), retirer la copie de travail
(d'abord la jonction `node_modules`, par `cmd /c rmdir`), puis refaire l'installeur
(`npm run build:win`). L'équipe déjà installée ne se renomme pas seule : page Équipe.
La mise à jour automatique n'existe pas : il faudrait un endroit où publier les versions.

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

- Écrans de la deuxième vague encore vides : salons, missions et demandes d'accord ; bases de
  données ; tableau de bord ; le reste des réglages. La page Équipe est faite (lot 2). Le travail
  inachevé de ces écrans est sur la branche `dev/vague-2-en-cours`, **interrompu le 04/12/2026** :
  il ne compile pas (la modale « Nouveau salon » manque), rien n'y est vérifié ni relu, et il
  date d'avant le lot 2 (conflits à prévoir dans `Saisie.tsx`, `PageEquipe.tsx`, `PageReglages.tsx`).
- Pour reprendre : reprendre écran par écran depuis `dev/vague-2-en-cours` (`git show`), sur la
  base de `dev/lot-2`, et vérifier chacun par une capture.

## À faire

- Vérifier en vrai, faute de serveur sous la main : une connexion à un SQL Server, la lecture par
  un agent (`mcp__bases__lire`), le chiffrement du mot de passe par Windows sur un vrai compte.
- Reprise d'une conversation Claude Code existante dans un fil : écrite, pas rejouée en vrai.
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
- Les pièces jointes en attente se perdent quand on change de fil (le texte, lui, reste en
  brouillon). Un agent lit les images, les PDF et le texte, pas Word, Excel ni l'audio.
- L'accueil d'un fil vide répète le rôle de l'agent (« Développeur .NET. Développeur .NET. »).
- Dans le bureau, cliquer un agent sans fil ouvre la modale sans projet ni agent choisi d'avance.
- Le linter signale environ 1 200 avertissements de fins de ligne (fichiers en CRLF sur le
  disque, Prettier attend LF) : un `.gitattributes` avec `* text=auto eol=lf` les ferait taire.
- `OFFICEWORKING_DONNEES` reçoit un sous-dossier `donnees` : les fiches sont dans
  `<dossier>\donnees\equipe`.
