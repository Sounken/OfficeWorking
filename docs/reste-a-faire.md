# Reste à faire

Tenu à jour à chaque étape terminée. Dernière mise à jour : 29/12/2026.

## Atelier : outils, espaces, navigateur, automatisations (29/12/2026)

Fait : panneau en outils, bouton Run, navigateur et appareils, espaces, sessions, automatisations,
Git et PR depuis l'onglet Changes, titres automatiques.

Reste :

- Sans `garde-fous.json`, l'application n'interdit aucun site (choix de Damien, 29/12) ni aucune base :
  pour les bases, le hook du poste de Damien tient la règle, mais pas sur un autre poste.
- Vérifier, sur la version installée, que les cookies du navigateur sont bien chiffrés.
- Premier essai des PR sur un vrai dépôt, avec un vrai jeton, GitHub puis Gitea.
- `ssh2` incomplet dans `node_modules` sur le poste de Damien : il le réinstalle s'il en a besoin ;
  d'ici là, `ssh.test.ts` ne tourne que sur GitHub.
- Remarques de la relecture du 29/12, sans gravité : un « Ranger dans » refusé ne dit rien ; un
  projet replié revient déplié après une recherche ; le brouillon d'une PR se perd en changeant
  d'onglet ; Run relit le projet à chaque changement d'état tant que ses commandes ne sont pas
  choisies ; après un commit arrêté au bout de 10 min, un nouveau fichier peut rester annoncé à Git.
- Clés API : premier essai avec de vraies clés (Planka, OVH, Discord), par Damien ; seuls les en-têtes et la
  signature sont testés, sur un service local.
- `history.back()` lancé par une page vers un site interdit : à essayer avec la garde du navigateur.
- Terminal, avis de Ryan du 29/12, sans bloquer : freiner la sortie en rafale (`cat` d'un très gros
  fichier : la fenêtre rame, xterm abandonne au-delà de 50 Mo en attente) ; noter date, serveur et compte
  de chaque ouverture, jamais le contenu.
- Terminal sur un serveur : premier essai sur un vrai serveur, par Damien. Pas de transfert de fichiers
  (SFTP) ni de connexion par clé.

## Fil « Tous les projets » (28/12/2026)

Fait : Pam, son fil unique, ses trois outils de lecture (`src/main/transverse/`).

Reste, à décider à l'usage :

- La laisser écrire un message dans un autre fil, avec accord.
- Supprimer ce fil depuis l'interface (aujourd'hui, seul son contexte se vide).
- `voir` relit le journal de chaque fil : à mesurer sur une installation chargée.

## Serveurs (28/12/2026)

Fait : page Serveurs, plusieurs comptes par serveur, outil des agents avec accord à chaque commande.

Reste :

- Premier essai sur un vrai serveur, une fois validé par ceux qui gèrent la sécurité du serveur.
- Connexion par clé plutôt que par mot de passe, si un serveur la demande.
- Passer à `ssh2` 2 quand cette version aura quelques mois.

## Équipe sur Opus 5.6 et Sonnet 5.6 (22/12/2026)

Fait : les deux modèles dans la liste, les onze fiches de départ dessus, SDK 0.3.355.

Reste :

- Copier les versions 0.15.0 à 0.18.0 sur le Gitea : la publication par GitHub Actions ne les y met pas.
- Voir avec ceux qui gèrent l'antivirus du poste les alertes du 22/12/2026.
- Trois composants en retard d'une version majeure, à reprendre quand leurs voisins suivront :
  ESLint 10 (`eslint-plugin-react` s'arrête à la 9), TypeScript 7 (`typescript-eslint` s'arrête
  avant la 6.1), `@types/node` 26 (Electron 45 embarque Node 24).
- Refaire la référence du banc de l'équipe : les mesures du 11/12 portent sur les versions 5.5 et
  sur onze agents ; l'équipe est à cinq depuis le 23/12, et ses consignes ne sont pas mesurées.

## Interface à la manière de Raycast Agents (18 et 22/12/2026)

Fait et fusionné dans `main` le 22/12 : panneau de droite d'un fil
(Changes, Terminal, Bureau), partage par lien de branche ou de PR, en-tête en fil d'Ariane,
bulles, phrase de résumé et carte des fichiers modifiés par tour, saisie avec modèle, effort et
mode d'accord, arrondis larges, calendrier de contributions ; le 22/12, correctifs de l'audit du
21/12, palette de commandes, missions en cours sous leur fil, menu du fil, diff coloré, canal de
l'équipe retiré. Décisions dans `docs/decisions.md`.

Reste :

- Relecture de sécurité par Ryan du terminal (une fenêtre compromise pourrait s'en servir), du
  contrôle de la page appelante (`src/main/page-attendue.ts`) et du domaine `changements` :
  relus le 22/12/2026 par la session qui a préparé la 0.15.0, sans défaut bloquant ; pas par Ryan.
- À essayer à la main : la question posée à la fermeture pendant qu'un agent travaille, et
  l'application dans une fenêtre étroite.
- `npm audit` : 11 alertes, surtout dans les outils de construction ; à revoir quand
  `electron-updater` et `electron-builder` publieront une version corrigée.
- Le terminal dans l'installeur : module natif `node-pty`, à vérifier sur une version
  installée.
- `postinstall` ramené à `install-electron` : `node-pty` (N-API, binaires fournis)
  n'a pas à être recompilé, et la recompilation exigeait Visual Studio, absent du poste. Un
  futur module natif hors N-API ne serait plus recompilé sans qu'on le voie : à confirmer.
- Pousser une branche depuis l'interface : écarté pour l'instant, car un push de l'interface
  passerait à côté des garde-fous des agents (secrets dans le diff).
- Une section « Récents » dans la colonne de gauche, comme chez Raycast : écartée tant que
  tous les fils ont un projet (elle doublerait la liste).

## Audits du 09/12/2026 — fonctionnement de l'équipe

Fait : `CLAUDE.md` remis en règles en vigueur, journal dans `docs/decisions.md` ; fiche du chef
exclue des fichiers d'instructions (`.claude/settings.json`) ; banc de l'équipe
(`scripts/banc-equipe/`) ; mesures résumées dans `docs/decisions.md` ; décisions de
Damien du 09/12 au soir (délégation au cas par cas appliquée ; plafonds des comptes rendus,
mode d'accord et prénoms gardés).

Reste, dans l'ordre conseillé (à reprendre le 10/12 sur le poste de travail). Le mode d'emploi
pas à pas, avec les commandes, est dans `docs/banc-equipe/essais.md` :

1. ~~**Remettre le poste d'aplomb après le `git pull`**~~ : fait le 10/12 sur le poste de
   travail (types, lint sans erreur, 1 014 tests, juges sains). Le test Git des garde-fous
   dépassait 5 s quand toute la suite tourne : délai porté à 30 s.
2. **Prendre la nouvelle fiche du chef.** Lancer l'application : si la fiche installée du chef
   a été modifiée ou vient d'une installation ancienne, la version « délégation au cas par
   cas » est proposée dans la page Équipe ; l'accepter. Tant que ce n'est pas fait, le chef
   garde l'ancien mandat sur ce poste.
3. **Voir en vrai « Envoyer maintenant » et l'arrêt d'un fil** sur les cas non vérifiés
   (pièce jointe, mission en cours, questionnaire, Ctrl+Entrée ; `essais.md`, point 2).
4. *Fait le 10/12 : `ref-travail`, deux passes, 6,94 $ par passe, bruit 7 %, 5/5 et 5/5. Les 3 échecs
   comptés viennent du même test Git trop lent dans les clones d'avant la correction, pas de
   l'équipe : le juge lance maintenant Vitest avec 30 s par test, et
   les trois tâches rejugées sont réussies.* **Refaire la référence du banc sur ce poste**, sous le nom `ref-travail`, en deux passes
   (`essais.md`, point 3). Le dépôt contient maintenant la délégation, les clones se font
   avec `core.autocrlf=false` et le contexte de départ dépend du poste : les 25 résultats du
   09/12 ne servent plus de référence. Une passe coûte environ 5 $ au tarif de l'API et 15 à
   20 min ; le poste doit avoir Claude Code connecté.
5. **Mesurer le prix du modèle**, la piste que le banc désigne, un essai à la fois
   (`essais.md`, point 4) : la demande envoyée droit à un développeur sur Sonnet
   (`--agent lea`, variante `direct-lea`), puis le chef sur Sonnet (`chef-sonnet`) ou à effort
   moyen (`chef-medium`). Rien n'est gardé sans cette mesure.
   *Essai 1 fait le 10/12 (une passe, même code que `ref-travail`) : `direct-lea` 5/5, 2,49 $
   contre 6,94 $ (−64 %), 26,9 min contre 34,7. Le jeu de tâches ne départage pas la qualité
   (point 7) : à confirmer sur des tâches difficiles avant de choisir le modèle de l'agent
   principal. Reste : essai 2 (`chef-sonnet`), puis une variante du chef en `xhigh`.*
   Idées du 10/12 (Damien) : agent principal le meilleur possible si la mesure le confirme ;
   tâche « dix demandes indépendantes » au banc (goulot d'un seul fil).
6. **Publier**, si la version doit partir : changer la version de `package.json`, puis
   `npm run publier` (`-- --essai` d'abord). Ni la délégation au cas par cas ni « Envoyer
   maintenant » ne sont dans une version publiée (dernière : 0.13.1).
7. **Durcir le jeu de tâches** (`scripts/banc-equipe/taches.mjs`) : les cinq tâches actuelles
   réussissent toutes sur la référence, elles ne départagent pas les variantes sur la
   réussite. Ajouter des demandes que l'équipe a ratées ou payées cher (le 08/12 : 140,56 $,
   dont 72 % en missions), puis une seconde passe par variante.
   *Fait le 10/12 : cinq tâches difficiles (`envoyer-maintenant`, `garde-fous-secrets`,
   `missions-fichiers-boucle`, `dix-demandes`, `interface-trois-styles`), chacune vérifiée
   (échoue au départ, passe à la référence). Après-midi : `opus-high` 5/5 (25,36 $), relecture à
   l'aveugle d'`envoyer-maintenant` (Opus 7/10, Sonnet 6/10, `docs/banc-equipe/`). Nuit du 10 au
   11/12 : passe 1 de `opus-xhigh`, `sonnet-high`, `sonnet-xhigh`, `fable-low`, `fable-medium`,
   passe 2 de `opus-high` et `sonnet-high`, relectures à l'aveugle par tâche (copies dans le
   dossier temporaire de la session, `relecture-nuit/`), bilan et page des interfaces
   (`out-banc/interfaces/index.html`). Plus aucun appel à Claude après la limite calculée
   (4 h 30) : fenêtre de 5 h neuve à 8 h. La nuit a saturé le poste (tâches plafonnées,
   écartées). Conclu le 11/12 : chef sur Sonnet high (`docs/decisions.md`). Tâche
   `accueil-patient` ajoutée (Liquid Glass) ; passes 2 non menées (poste trop chargé à trois
   séances : une tâche à la fois désormais).*
8. **Vérifier la délégation sur de vraies journées** : part des missions dans la dépense et
   coût par demande, dans le tableau de bord, comparés au 08/12.

Audits du 10/12 : corrections appliquées le 11/12 (`docs/decisions.md`). Restent des
signalements, sans correction :

- Effort du modérateur de salon égal à celui du chef (`seance.ts`, profil `moderation`) : à
  mesurer au banc, sur des salons, en `low` puis `medium` contre `high`.
- Message envoyé pendant le tour (Ctrl+Entrée) : Claude Code le place après un résultat d'outil,
  où il peut être pris pour une injection. Vérifier que l'agent ne s'en méfie pas.
- Fil en cours : le mode d'accord et la liste de l'équipe restent ceux du premier tour
  (`snapshot`) ; le contrôle, lui, suit le mode réglé. Piste : une ligne jointe au message quand
  le mode a changé.
- Refus des classifieurs de sécurité (`stop_reason: "refusal"`) : le fil afficherait une erreur
  générique de Claude Code. Vérifier ce que rend le SDK, puis donner une phrase propre au refus.
- Tour réussi sans texte dans un fil direct : message vide « terminé » (`seance.ts`).
- Compte rendu du chef : « deux ou trois phrases » dans sa fiche contre « 10 lignes, rubriques »
  dans les règles. À décider : les rubriques valent-elles pour le chef qui rend compte à Damien ?

À décider par Damien, relevé le 09/12 au soir :

- Arrêter un fil arrête aussi les missions qu'il a confiées : voulu, ou les missions doivent-
  elles finir ?
- Le mode d'accord et la liste de l'équipe n'atteignent pas un fil en cours : Claude Code
  garde le prompt système du premier tour jusqu'au compactage. L'accord lui-même suit le mode
  réglé (hook et arbitrage) ; seul le texte lu par l'agent retarde. Le passer dans le message
  du tour le corrigerait.
- Deux idées de sécurité, avec l'avis de Ryan : un journal des refus nets au tableau de
  bord, l'arrêt du tour après plusieurs refus nets d'affilée.
- Dire aux agents la part de la fenêtre de 5 heures déjà consommée, pour qu'ils finissent
  l'étape en cours et laissent un état reprenable quand il reste peu. À mesurer : un budget
  affiché trop serré fait s'arrêter les agents trop tôt.

Petites corrections, sans ordre :

- L'arrêt net d'un tour passe par une option du SDK qui n'est pas dans ses types
  (`interrupt({ cancelQueued: true })`, `seance.ts`), avec un secours au bout de 5 s : à
  revoir à chaque montée de version du SDK.
- Le détail des jetons (entrée, sortie, cache lu et écrit) est gardé par tour mais ne
  s'affiche nulle part dans l'application : seul le banc le lit.
- `CLAUDE.md` fait un peu plus de 230 lignes ; le repère conseillé est 200.

- Balayage de l'effort par agent, limites de tours des salons : non mesurés.
- Skills synchronisées de l'organisation : à corriger à la source, pas ici.

Sur le poste où le banc a tourné le 09/12 seulement, pas sur l'autre : supprimer les dossiers
`banc-equipe` du dossier temporaire et `…banc-equipe…` de `~/.claude/projects/`, ainsi que
`out-banc/` à la racine du dépôt (ignoré par Git).

## Lot 13 — demandes de Damien du 08/12/2026 (soir), après un tour d'idées avec Oscar

Fait et fusionné le 08/12/2026 (1176 tests, captures) : les trois points ci-dessous, les
garde-fous de `custom-agent` dans l'application (Darryl, nouvel agent TypeScript du moteur) et
la grammaire des répliques du bureau (234 gabarits, scènes de 2 à 4 répliques, mémoire
anti-répétition). Non vérifié en vrai : notifications Windows, clic Accorder / Refuser, un vrai
tour du chef avec `poser_questionnaire`, un vrai refus des garde-fous. Reste : supprimer les
copies `..\OfficeWorking-*` (accord de Damien), réponses du bureau assorties au contenu (scènes
écrites en entier), répliques en réunion de salon, place de Darryl dans le bureau ; publier la
version (attend `OFFICEWORKING_MAJ_DEPOT` et `GITHUB_JETON` dans `local.env`).

Détail des trois missions de Léa :

- Consignes alignées sur le mode d'accord réel, comptes rendus de 10 lignes au plus, note de
  suivi seulement pour un gros changement, une vérification complète par lot ; Jim et Léa en
  effort élevé (`dev/consignes`).
- Réglages : mode d'accord, écran des demandes d'accord, alerte de consommation réglable,
  notifications Windows au texte neutre (`dev/reglages-accords`). Les logiciels de sécurité de
  la clinique pourraient bloquer les notifications : l'échec doit être silencieux.
- Questionnaire de décisions dans le fil : cases à cocher, recommandation pré-cochée, zone de
  texte par question (`dev/questionnaire`).

Validé, à faire ensuite :

- Intégrer à l'application les hooks du poste (`custom-agent`), pour qu'un collègue les ait.
  Attention : aucun nom de produit de sécurité de la clinique dans le dépôt.
- Premier lancement : choix des agents, ou une discussion qui demande le besoin de la personne
  et compose l'équipe selon son rôle ; le chef d'équipe est toujours présent. Vérification de
  Claude Code (installé, connecté).
- Fiches d'agents mises à jour avec l'application (une fiche jamais modifiée suit la nouvelle
  version).
- Écran Missions, peut-être dans l'accueil ; recherche dans les fils.

Écarté : demandes types en un clic. Plus tard : installeur signé ou déploiement.

## Lot 12 — publié en 0.7.0 le 08/12/2026

Fait et vérifié (928 tests, captures ; publié sans relecture, à la demande de Damien) :
finitions de `/clear` ; clé de fiche `lectureSeule` (Oscar) ; dixième teinte, indigo, pour
Oscar ; projet choisi d'avance et choix visible dans la modale Nouveau fil ; les agents lisent
tout le poste, sauf le fichier des connexions, et n'écrivent pas dans le dossier de données ;
lancements de capture sans fenêtre ni boîte d'erreur.

Reste :

- Finitions de `/clear` et délai de 60 s des captures non rejoués en vrai.
- Supprimer les anciennes copies de travail des agents (accord de Damien attendu).

Relecture de sécurité du lot 12 faite le 08/12/2026 (Ryan, 15 contournements prouvés) et
corrigée (1056 tests) : capture et scénario refusés sans `OFFICEWORKING_DONNEES` ; garde sur
les chemins réels (`\\?\`, partage local, point final, jonctions, noms courts) ; filet sur les
commandes qui visent AppData et `OfficeWorking` ; écriture refusée dans la configuration de
Claude Code (`~/.claude/`, `~/.claude.json`, `.claude/settings*.json`) ; agent en lecture seule
sans le serveur `bases` ; chef jamais en lecture seule. Reste de cette relecture :

- Le filet n'est pas une frontière : les agents tournent sous le compte Windows de Damien et
  pourraient déchiffrer les mots de passe des connexions (DPAPI, déduit, non éprouvé). La vraie
  frontière serait un compte Windows séparé pour les agents.
- Nom court 8.3 prouvé sur un nom existant seulement ; motif de `Glob` non ramené au réel.
- Le hook n'est pas rejoué sur un vrai tour d'agent.
- Faux refus acceptés : `rg "APPDATA|OfficeWorking"` dans le dépôt, un dépôt voisin écrit en
  relatif ; une commande `cat .claude/settings.json` (passer par `Read`).
- La consigne commune (`consignes.ts`) parle encore de `mcp__bases__lire` à un agent en lecture
  seule, qui ne l'a plus.
- Tous les agents non en lecture seule gardent la lecture des bases et `WebFetch` : une page
  piégée pourrait faire sortir un résultat de requête. Accepté avec le mode automatique.

Fait depuis : `CLAUDE.md` ne parle plus de « cinq agents » ; avatars de l'équipe agrandis
(24 à 40 px) pour remplir le bloc du bas de la colonne, vérifié par capture.

## Lot 11 — publié en 0.6.0 le 08/12/2026

Fait et vérifié (921 tests, captures, relecture sans bloquant) : `/clear` dans la saisie d'un fil
(vide la séance sans tour d'agent) ; Oscar, partenaire de réflexion, dans l'équipe de départ et
dans la salle de réunion du bureau.

## Lot 10 — publié en 0.5.0 le 08/12/2026

Vérifié (907 tests, captures) :

- liste de l'équipe équilibrée, barre de défilement fine du fil, focus de la visionneuse,
  chemins d'images en `/` ;
- taille du contexte sous la saisie ; import limité aux vrais projets (`.wdp` compris) ;
- agents libres assis normalement (gorgée de café, étirement rare ; `bureau/gestes.ts`) ;
- canal de l'équipe par projet : messages de deux lignes, réactions emoji, environ 320 jetons
  de plus au départ d'un agent (estimé) ; le moteur y annonce lui-même chaque mission confiée ;
- résumé d'un agent au clic dans la liste de l'équipe (tâche, action en cours, « Lui écrire »).

Relu avant publication ; corrigé : liste fermée d'emojis, caractères invisibles refusés, annonce
de mission sans risque de blocage, projet inconnu refusé.

Non vérifié en vrai : envoi depuis le panneau d'un agent et depuis la page du canal, réaction
de Damien au clic. La modale de nouveau fil ne connaît pas le projet courant.

## Lots 7 et 8 — demandes de Damien du 08/12/2026 (publiés en 0.2.0 et 0.3.0)

Fait et vérifié (tests, captures) : incrustation jusqu'en bas puis en haut à droite par défaut ;
saisie sur une ligne ; écrans Bases de données, Tableau de bord, Réglages ; mises à jour
automatiques depuis les versions du Gitea (`npm run publier`) ; mode automatique sans refus des
règles du poste ; file d'attente des messages ; seul le fil du chef à gauche ; retours de mission
repliés ; contexte de départ des agents allégé (54 000 → 30 000 jetons) ; consommation visible
pendant le tour (jetons) ; skills par agent ; bureau coupé à la cuisine, visites du chef, agents
occupés ou libres visibles.

Reste :

- Lot 9 (0.4.0) : chemins d'images cliquables dans le fil, visionneuse. Reste : le focus revient mal au lien à la fermeture de la visionneuse (liens recréés à chaque rendu dans `TexteRiche`) ; un message d'application d'une seule ligne n'a pas de lien ; les chemins écrits avec `/` ne sont pas détectés.
- Non prouvé en vrai : l'installation d'une mise à jour (`quitAndInstall`), la file d'attente sur
  un vrai tour, l'activité du bureau sur un vrai tour.
- À vérifier : un tour interrompu sur une session reprise pourrait voir ses jetons comptés deux
  fois (`en-cours.ts`, `partDuTour`).
- Un nom de skill mal tapé dans une fiche est ignoré sans avertissement.
- Installeur non signé. Les versions passent désormais par GitHub, en HTTPS (le Gitea en HTTP
  est abandonné).
- Publication sur GitHub (`npm run publier`) jamais faite en vrai : l'essai du 08/12/2026
  s'arrête faute de `OFFICEWORKING_MAJ_DEPOT` et `GITHUB_JETON` dans `local.env` (à ajouter par
  Damien), puis publier la 0.7.1.
- La consommation en cours de tour relit tout le journal à chaque message : à espacer si le
  journal grossit.

## Lot 2 — demandes de Damien du 07/12/2026 (branche `dev/lot-2`)

Écrit par des sous-agents, relu, vérifié par capture et fusionné dans `dev/lot-2`.

| N° | Demande | État |
|---|---|---|
| 1 | La modale d'import d'un projet déborde de son cadre | fait, vérifié par capture |
| 2 | Envoyer des fichiers et des captures d'écran | fait, vérifié par un vrai envoi ; la voix est abandonnée (décision de Damien) |
| 3 | À l'ouverture d'un projet, parler au chef d'équipe sans choisir d'agent | fait, vérifié par scénario |
| 4 | Page Équipe : voir les agents, régler leur modèle et leur effort | fait, vérifié par scénario ; la fiche se modifie, un agent se crée et se supprime |
| 5 | Personnage de Damien : homme brun, coupe dégradée très courte | fait, vérifié par capture |
| 6 | Logo de l'application, barre du haut, pastilles à la place des boutons Windows | fait, vérifié par capture ; déplacement de la fenêtre à la souris, clics sur la barre et icône de la barre des tâches à voir en vrai |
| 7 | Mode sombre (palette Gruvbox dark soft) | fait, vérifié par capture ; le changement de thème au clic est à voir en vrai |
| 8 | Comparatif de quatre réglages d'agent | fait : 12 séances réelles sur trois tâches, dont une interface HTML relue à l'aveugle ; remplacé depuis par le banc de l'équipe |

Reste de ce lot :

- Voir en vrai, application lancée : les trois boutons Windows sur la barre transparente, le
  déplacement de la fenêtre, l'icône, le passage clair / sombre, un glisser-déposer depuis
  l'Explorateur, une capture Win+Maj+S collée.
- Comparatif : les tests et les contrôles ne départagent pas (les quatre réglages réussissent
  tout) ; seule la relecture du code de l'interface sépare, et elle n'a été faite qu'une fois.
  Pour un classement sûr : refaire la relecture deux ou trois fois, ou ajouter une tâche plus
  dure (plusieurs fichiers, consigne floue). La relecture n'est pas dans le lanceur.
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
| 1 | Redimensionner l'incrustation du bureau | fait et fusionné : poignée, de 240 px à la moitié de la fenêtre, largeur retenue ; à la vraie souris, à voir en vrai |
| 2 | Disposition fidèle au plan de la série : accueil à l'entrée, agents répartis par zone | fait et fusionné, vérifié par capture : 19 postes, Pam à l'accueil, Jim et Dwight face à face, Kevin à la comptabilité, Kelly à l'annexe |
| 3 | Agents nommés Dwight, Jim, Pam, Kelly, Kevin, avec leurs personnages en pixel | fait et fusionné, vérifié par capture |

Reste de ce lot :

- Écarts avec le plan de la série : îlots à l'horizontale, salle de pause en ligne, attente en
  trois fauteuils, bureau cloisonné sans cloison, toilettes sans porte.
- L'équipe déjà installée ne se renomme pas seule : page Équipe.
- La mise à jour automatique n'existe pas : il faudrait un endroit où publier les versions.

## Lot 5 — demandes de Damien du 07/12/2026 : usage et sécurité

| N° | Demande | État |
|---|---|---|
| 1 | Usage : dépense du jour au tarif de l'API, en petit dans la colonne | fait, vérifié par capture sur des données d'essai |
| 2 | Détail dans une modale : par modèle, par agent, limites de l'abonnement | fait, vérifié par capture sur des données d'essai (`?modale=usage`) |
| 3 | Roue du pourcentage des 5 heures dans la saisie d'un fil | fait, vérifié par capture ; l'infobulle et l'avancée pendant un vrai tour sont à voir en vrai |
| 4 | Dwight devient RSSI (gouvernance) | fait dans l'équipe de départ |
| 5 | Un alternant en cybersécurité, expert technique, auprès de Dwight | fait : Ryan (prénom choisi par Claude, à confirmer), à côté de Dwight dans le bureau, vérifié par capture |
| 6 | Une fiche qui explique la clinique aux deux | fait : `equipe/connaissances/clinique.md`, jointe à leurs consignes par la clé `connaissances` de leur fiche |

Reste de ce lot :

- La fiche de la clinique dans le dépôt ne nomme ni serveur, ni adresse, ni produit de sécurité.
  Pour en dire plus aux deux agents, compléter la copie installée, hors de Git :
  `<données de l'application>\connaissances\clinique.md`.
- La page Équipe ne montre pas quelles connaissances reçoit un agent.
- `equipe/claude.md`, la fiche du chef d'équipe, est lue par Claude Code comme le `CLAUDE.md` du
  dossier `equipe/` (Windows ne distingue pas les majuscules) : une session qui développe
  OfficeWorking et lit un fichier de `equipe/` reçoit « Tu es Claude, chef d'équipe… Tu ne codes
  pas toi-même ». À corriger en renommant la fiche (l'identifiant `claude` sert dans le code et
  dans les données installées : à faire avec une reprise).
- La présence du texte de la clinique dans un vrai tour d'agent n'est pas vérifiée (seulement
  dans le moteur construit).

## Lot 6 — demandes de Damien du 07/12/2026 : disposition, accords, vie du bureau

| N° | Demande | État |
|---|---|---|
| 1 | Bureaux en long, face à face, avec une troisième personne au bout ; comptoir d'accueil en quart de cercle | fait par la session principale d'après ses images, validé par Damien sur capture : deux grappes de trois, comptoir de cinq cases contre le mur de gauche, carte de 54 × 26 cases, 18 postes |
| 2 | Les agents ne demandent plus rien : mode automatique par défaut | fait : `modeAccord` vaut `automatique` (`src/main/accords/mode.ts`). Les suppressions, les actions sur une base, les changements d'interface et d'équipe partent sans question. Restent refusés : le dossier de données de l'application, toute écriture par l'outil de base, ce que les hooks du poste bloquent, et ce qu'une règle du poste soumet à accord |
| 3 | Les agents se déplacent pour se confier une tâche et lâchent de petites phrases en pause, sans dépenser l'usage | fait, vérifié par capture sur une mission d'essai : celui qui confie une mission marche jusqu'au poste du collègue et la lui dit, l'agent revient dire qu'elle est finie (`bureau/echanges.ts`) ; petites phrases écrites dans `bureau/repliques.ts`. Aucun appel à Claude : 0 % de l'usage |

Reste de ce lot :

- **Rien de ce lot n'est poussé** : la relecture avant le push (skill `CSTH-revue-code`) a été
  arrêtée le 07/12/2026 pour ne pas consommer l'usage. À refaire, puis pousser `dev/lot-2`.
- Vérifié en vrai le 07/12/2026 : en mode automatique, un agent supprime un fichier d'essai sans
  demande d'accord et finit son tour. L'action s'affiche pourtant « en erreur » alors que le
  fichier est bien supprimé : à regarder.
- Une action sensible que le poste soumet lui aussi à accord est refusée
  (`origineDeLaDemande`, `src/main/accords/mode.ts`) : corrigé après la relecture automatique
  de sécurité, testé en unitaire seulement.
- Le mode d'accord ne se change dans aucun écran : pour revenir aux demandes, modifier
  `modeAccord` dans `reglages.json` (`tout_sauf_sensible` ou `demander`). L'écran des demandes
  d'accord reste vide : sans lui, ces deux modes bloquent l'agent.
- Les échanges d'un salon (deux agents qui se répondent) ne se voient pas dans le bureau : seules
  les missions font se déplacer les agents.
- L'échange d'une vraie mission n'est pas vérifié en vrai (seulement sur une mission d'essai
  écrite dans les données).

## Lot 7 — écrans Bases de données, Tableau de bord, Réglages (branche `dev/lot-7-ecrans`)

Repris de `dev/vague-2-en-cours`, adaptés au code actuel, vérifiés par capture en clair et en
sombre sur des données d'essai (dossier temporaire, jamais les vraies données).

| N° | Écran | État |
|---|---|---|
| 1 | Bases de données : liste, ajout et modification (mot de passe vide = inchangé, le moteur le garde), Tester, suppression avec confirmation, journal des lectures des agents | fait, vérifié par capture ; le test et l'ajout n'ont pas touché un vrai serveur |
| 2 | Tableau de bord : coût du jour, sept derniers jours en courbe, limites de l'abonnement, répartition par agent et par modèle, état du poste | fait, vérifié par capture |
| 3 | Réglages : blocs indépendants (apparence, nom affiché, salons et lectures de bases) ; le bloc « Mise à jour » s'ajoute dans `PageReglages.tsx` | fait, vérifié par capture ; erreur de saisie et enregistrement rejoués |

Reste de ce lot :

- **Le choix du mode d'accord n'est pas exposé dans les réglages** : l'écran des demandes
  d'accord est vide, et les modes « tout sauf le sensible » et « demander » bloqueraient les
  agents. À ajouter avec l'écran des demandes.
- Vérifié sans serveur SQL : le message d'un mot de passe illisible et l'erreur de création. Un
  test réussi, et le chiffrement du mot de passe par Windows, restent à voir sur un vrai compte.
- Les bornes du nom, des prises de parole et des lignes sont écrites deux fois (`main/reglages/
  bornes.ts` et les blocs de réglages) : l'interface ne peut pas importer le moteur. Les déplacer
  dans `src/shared/` les unifierait.
- Retirés de l'ancien tableau de bord, faute de demande : le bloc « L'équipe en ce moment »
  (agents occupés, missions, accords en attente).

## Relevé par la revue avant le push du 07/12/2026

Corrigé avant le push : le dossier de données de l'application est interdit aux agents, un outil
que les règles ne connaissent pas demande l'accord, les guillemets typographiques de PowerShell
sont lus. Reste, non corrigé :

Moteur

- ~~La lecture d'une base ne demande jamais l'accord~~ : voulu, décision de Damien du
  08/12/2026 (seule l'écriture est refusée).
- Le message d'erreur de SQL Server relayé à l'agent peut nommer le compte et la base
  (`connexions/erreurs.ts`).
- En mode « demander », le résumé de la demande d'accord vient de l'agent (`resume-action.ts`).
- `-WhatIf` lève la demande d'accord pour tout programme, pas seulement les commandes PowerShell.
- ~~Une fiche d'agent mal formée bloque le chargement de toute l'équipe~~ : écartée avec un
  message au journal, les autres se chargent ; seule une fiche de chef mal formée bloque, avec
  un message qui le dit (`equipe/chargement.ts`). L'interface ne voit pas encore les fiches écartées.
- La clé qui protège les mots de passe (`Local State`) est lisible par un programme de la
  session : exposition à vérifier. Proposition : chiffrer ensemble serveur, compte et mot de passe.
- Outils du SDK à interdire d'office, à vérifier : `Artifact`, `PushNotification`,
  `SendUserFile`, `SendUserMessage`, `ScheduleWakeup`, `SendMessage`, `EnterWorktree`. Choix à
  confirmer : `TaskStop`, `Skill` et `SubagentHandback` sont classés sans effet.
- Le coût d'un tour suppose que `total_cost_usd` est un cumul de la séance (`cumul.ts`) : non vérifié.
- `APPELS` accepte une méthode oubliée du contrat sans erreur de compilation.
- Code en double : `reponse` et `reponseEnErreur`, `estObjet`, deux `cheminCourt`. Des échecs
  attendus sont levés en exception. Un signal de repli n'est jamais annulé (`outils-equipe.ts`).

Interface

- **L'écran des demandes d'accord est vide** (`accords/DemandesAccord.tsx` ne rend rien) : un
  agent qui demande un accord reste bloqué. Le mode automatique (lot 6) évite ce blocage ;
  l'écran reste à faire pour les deux autres modes.
- Le rendu Markdown d'un message se recalcule à chaque morceau reçu.
- `pieces-en-attente.ts` n'a pas de test. L'horodatage d'un vieux message n'a pas l'année.

Divers

- **Le dépôt GitHub est public**, et doit le rester tant que l'application installée lit ses
  versions sans jeton. Le passer en privé demanderait un autre lieu pour les versions : un jeton
  de lecture dans l'installeur serait lisible par quiconque l'a.
- L'identité Git n'est pas réglée sur le poste : les commits portent le nom du compte Windows.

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

- Écrans de la deuxième vague encore vides : salons, missions et demandes d'accord. Les pages
  Équipe (lot 2), Bases de données, Tableau de bord et Réglages (lot 7) sont faites. Le travail
  inachevé qui reste est sur la branche `dev/vague-2-en-cours`, **interrompu le 04/12/2026** :
  il ne compile pas (la modale « Nouveau salon » manque), rien n'y est vérifié ni relu, et il
  date d'avant le lot 2 (conflits à prévoir dans `Saisie.tsx`, `PageEquipe.tsx`).
- Pour reprendre : reprendre écran par écran depuis `dev/vague-2-en-cours` (`git show`), sur la
  base de `dev/lot-2`, et vérifier chacun par une capture.

## À faire

- Vérifier en vrai, faute de serveur sous la main : une connexion à un SQL Server, la lecture par
  un agent (`mcp__bases__lire`), le chiffrement du mot de passe par Windows sur un vrai compte.
- Reprise d'une conversation Claude Code existante dans un fil : écrite, pas rejouée en vrai.
- Fusionner `dev/lot-2` dans `dev/lot-1`, puis dans `main`, quand Damien a vu l'application.
- Tableau Planka du projet (jetons à demander à Damien).

Fait depuis : le premier installeur (`npm run build:win`, dans `dist/`), le dépôt distant sur le
Gitea (`main`, `dev/lot-1` et `dev/lot-2` poussées après revue ; `dev/vague-2-en-cours` reste
locale), la fiche du projet dans le coffre.

## Défauts connus

- Un agent supprimé laisse ses fils : ils restent lisibles mais refusent l'envoi.
- Retirer un projet n'émet pas d'événement : l'interface retire elle-même le projet et ses fils.
- Le journal des lectures de bases grandit sans limite et peut contenir des données lues par
  les agents : prévoir une purge.
- Un SQL Server ancien (TLS 1.0) peut refuser l'échange chiffré : décocher « Chiffrer l'échange ».
- Une séance de travail neuve charge environ 30 000 jetons de contexte (54 000 avant le
  08/12/2026 : liste des skills du poste et outils inutiles retirés). Restent, mesurés avec
  `getContextUsage` : règles du poste 13 600 (`CLAUDE.md` global et du projet, conventions),
  outils de Claude Code 10 900, consignes de base de Claude Code 2 500. `Bash` et `PowerShell`
  pèsent 1 800 jetons à eux deux : en retirer un gagnerait autant, mais change la façon dont
  les agents travaillent.
- Le mode « tout sauf sensible » est un filet : il reconnaît les commandes courantes, pas toutes
  les façons de supprimer ou d'atteindre une base.
- Les connecteurs du compte Claude (MCP) sont coupés dans les séances des agents.
- Vitest échoue depuis Git Bash sur ce poste : lancer `npm test` depuis PowerShell.
- Les pièces jointes en attente suivent le fil (en mémoire de la fenêtre : un rechargement les
  perd). Un agent lit les images, les PDF et le texte, pas Word, Excel ni l'audio.
- Le linter ne signale plus les fins de ligne (`endOfLine: auto` dans `.prettierrc.yaml`,
  09/12/2026) ; après un `git pull`, supprimer `.eslintcache` une fois. Restent une centaine
  d'avertissements de mise en forme, que `npm run lint -- --fix` corrigerait.
- `OFFICEWORKING_DONNEES` reçoit un sous-dossier `donnees` : les fiches sont dans
  `<dossier>\donnees\equipe`.
- Un fichier de réglages illisible ne bloque plus le démarrage (corrigé le 08/12/2026) : la
  marque d'ordre des octets est tolérée dans tous les JSON du noyau ; un JSON cassé est renommé
  en `reglages.json.illisible` et les réglages par défaut s'appliquent, sans message dans
  l'interface. Les autres fichiers JSON (projets, fils, missions…) lèvent encore une erreur s'ils
  sont cassés.
- L'usage affiché est un équivalent au tarif de l'API, calculé par Claude Code ; avec un
  abonnement, ce n'est pas une facture.
