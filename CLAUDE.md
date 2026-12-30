# OfficeWorking

Application de bureau (Windows) pour piloter une équipe d'agents Claude Code sur les projets
locaux du poste : projets, discussions avec chaque agent, salons entre agents,
automatisations, serveurs, tableau de bord. Projet personnel de Damien, destiné à être confié plus tard à un
stagiaire ou un alternant. Le reste à faire est dans `docs/reste-a-faire.md` ; l'historique des
décisions, dans `docs/decisions.md`. Ce fichier énonce les règles en vigueur.

## Commandes

| Action | Commande |
|---|---|
| Lancer l'application (rechargement automatique) | `npm run dev` |
| Vérifier les types | `npm run typecheck` |
| Tester | `npm test` |
| Linter | `npm run lint` |
| Construire | `npm run build` |

Pas de compte de test : l'application utilise la connexion Claude Code du poste.

**Depuis PowerShell, pas Git Bash** : Git Bash fait échouer Vitest sur ce poste et transforme
une route comme `/equipe` en chemin Windows.

**Construire l'installeur demande l'accord de Damien, à chaque fois** (`npm run build:win`,
`npm run publier`, même avec `-- --essai`) : le 22/12/2026, l'antivirus du poste a pris cette
construction, lancée par Claude Code, pour une activité malveillante et a mis en quarantaine
l'installeur et une partie de `node_modules`. `npm run build` et `npm run dev` ne construisent
pas d'installeur et restent libres. L'installeur se construit donc sur GitHub
(`.github/workflows/installeur.yml`) : onglet « Actions » du dépôt, ou pousser vers GitHub une
branche `installeur/…`. Il se télécharge depuis la page de l'exécution, pendant 7 jours, avec un
compte GitHub ; rien n'est publié. Pour publier : voir « Mises à jour automatiques ».

### Vérifier en vrai

Hors version installée, six variables d'environnement pilotent l'application
(`src/main/index.ts`, `src/main/mise-a-jour/mise-a-jour.ts`) :

| Variable | Effet |
|---|---|
| `OFFICEWORKING_DONNEES` | dossier de données de remplacement, pour ne pas toucher aux vraies |
| `OFFICEWORKING_ROUTE` | écran ouvert au lancement, par exemple `/equipe` |
| `OFFICEWORKING_CAPTURE` | fichier PNG écrit après 4 s, puis l'application se ferme |
| `OFFICEWORKING_SCENARIO` | script joué dans la fenêtre (il a `window.bureau`) ; `console.log('SCENARIO_FIN')` ferme l'application, après la capture si elle est demandée |
| `OFFICEWORKING_DELAI_MAX` | délai de garde d'une capture ou d'un scénario, en secondes (60 par défaut) ; le banc de l'équipe l'allonge pour mener de vrais tours d'agents |
| `OFFICEWORKING_MAJ_ESSAI` | adresse d'un dépôt de remplacement (`http://hote:port/proprietaire/depot`) : active la recherche de mises à jour, inactive sinon hors version installée |

Après `npx electron-vite build`, lancer `npx electron .`. Un scénario qui appelle
`fils.envoyer` lance un vrai tour d'agent : il consomme l'abonnement. Avec une capture ou un
scénario, la fenêtre reste cachée et se dessine hors écran (`offscreen`) : environ 40 images/s,
`requestAnimationFrame` s'utilise tel quel.

La skill `verify` du projet (`.claude/skills/verify/`, script `lancer.ps1`) enchaîne ces
étapes : construction, dossier de données d'essai, capture ou scénario, sortie à lire.

### Mises à jour automatiques

Les versions sont publiées sur GitHub. La version installée interroge l'API GitHub du dépôt
(`releases/latest`, adresse figée à la construction depuis `OFFICEWORKING_MAJ_DEPOT` de
`local.env`, de la forme `https://github.com/proprietaire/depot`), puis laisse electron-updater
lire `latest.yml` et télécharger l'installeur joint à cette version. Le dépôt doit rester public :
l'application lit sans jeton. Recherche au démarrage puis toutes les 4 h ; installation à la
fermeture ou sur « Redémarrer ».

Chaque version est publiée sur GitHub, que lit l'application, et sur le Gitea, qui en garde une
copie : l'adresse du Gitea n'entre pas dans l'application, car l'installeur est public.
Publier sur GitHub sans rien construire sur le poste : changer la version de `package.json`, fusionner
dans `main`, puis pousser l'étiquette `v<version>` vers GitHub **et vers le Gitea** ; le même workflow
construit et crée la version sur GitHub. **Toujours finir par la copie sur le Gitea**, une fois la
version visible sur GitHub : `npm run copier-sur-gitea` (GitHub ne peut pas joindre le Gitea). Elle
reprend les fichiers de GitHub, empreintes vérifiées, sans rien construire ni écrire sur le poste, donc
sans accord à demander ; `-- 1.0.0 1.1.0` copie des versions plus anciennes.
Publier sur les deux depuis le poste (construit l'installeur, donc avec l'accord de Damien) :
depuis le dossier principal, sur `main` à jour et propre et poussé sur les deux dépôts,
version de `package.json` changée, dans `local.env` les adresses `OFFICEWORKING_MAJ_DEPOT`
(GitHub) et `OFFICEWORKING_MAJ_GITEA`, et les jetons `GITHUB_JETON` (à grain fin, limité au
dépôt, droit « Contents » en écriture) et `GITEA_JETON` (droit « repository » en écriture) :
`npm run publier` (`-- --essai` construit et liste ce qui partirait, sans rien envoyer). Un dépôt
qui a déjà la version est passé : relancer après un échec termine la publication. Pour vérifier le mécanisme sans rien installer : servir un faux dépôt (API
`/api/v3/repos/<proprietaire>/<depot>/releases/latest`, comme un GitHub Enterprise, et dossier
`/<proprietaire>/<depot>/releases/download/v<version>/`) avec un fichier qui n'est pas un
exécutable, et lancer l'application avec `OFFICEWORKING_MAJ_ESSAI` ; le cache d'essai est
`%LOCALAPPDATA%\officeworking-updater-essai` (`dev-app-update.yml`).

## Architecture

Electron, monté avec electron-vite. Les dépendances vont dans un seul sens :
interface → passerelle → moteur.

- `src/shared/contrat.ts` : **le contrat** entre le moteur et l'interface (types, appels,
  événements). Le modifier d'abord, puis le code des deux côtés.
- `src/main` : le moteur (processus principal), un dossier par domaine.
  - `noyau` : stockage en fichiers JSON dans le dossier de l'utilisateur, diffusion des événements.
  - `seance` : un tour d'un agent, par le Claude Agent SDK. Seul endroit qui appelle le SDK.
  - `equipe`, `projets`, `espaces`, `fils`, `missions`, `salons`, `accords`, `automatisations`,
    `connexions`, `serveurs`, `cles-api` (services appelés avec une clé), `changements` (lecture de Git), `depot` (commit, push, PR), `fichiers`,
    `lancement` (bouton Run), `navigateur` (vues web du panneau), `terminal`,
    `tableau-de-bord`, `transverse`, `reglages`, `poste` (vérification du poste : Claude Code installé et
    connecté, règles du poste ; lecture seule, la connexion n'est vue que par la présence de son
    fichier, jamais lu), `obsidian` (fiche d'un projet lue dans le coffre), `remplissage` (outils par
    lesquels un agent remplit l'application).
- `src/preload` : la passerelle. La fenêtre ne reçoit que les appels du contrat, sous
  `window.bureau`.
- `src/renderer` : l'interface. React, TypeScript strict, Tailwind, shadcn/ui. Thème de la
  clinique dans `src/renderer/src/styles/` (`jetons.css` est la source des couleurs).
- `equipe/` : l'équipe de départ, un fichier Markdown par agent, copiée au premier lancement.
  `equipe/connaissances/` : ce que des agents savent d'avance du lieu (`clinique.md`). La clé
  `connaissances` d'une fiche joint ces textes aux consignes de l'agent ; la copie installée
  (`<données>\connaissances\`) se complète hors de Git.
  La clé `skills` d'une fiche liste les skills de Claude Code de l'agent (`nom` ou `plugin:nom`),
  passées à l'option `skills` du SDK ; le chef d'équipe les a toutes, un agent sans clé n'en a
  aucune. Une fiche installée avant cette clé prend celles de l'agent de même identifiant dans
  l'équipe de départ (`equipe.ts`) ; une fiche qui a la clé, même vide, garde la sienne. Damien
  les modifie dans la fiche, page Équipe.
  Suivi des fiches (`src/main/equipe/depart.ts`, `<données>\equipe-depart.json`) : l'empreinte
  du sens de la version de départ dont vient chaque fiche. Au démarrage, une fiche intacte prend
  la nouvelle version ; une fiche modifiée, ou sans empreinte (installation ancienne), est gardée
  et la nouvelle version est proposée ; un nouvel agent est proposé. Accepter ou refuser passe
  par le contrat (`equipe.accepterMiseAJour`, `refuserMiseAJour`), jamais par un outil d'agent.
  Une version refusée n'est plus proposée (la suivante l'est) ; un agent de départ refusé ou
  supprimé ne l'est plus du tout.
- Tests : Vitest, à côté du code (`*.test.ts`), sur les règles seulement (accords, filtre de
  lecture SQL, tour de parole, synthèse de consommation).
## Règles propres au projet

- **Un agent ne voit jamais un mot de passe.** Les connexions aux bases sont chiffrées par
  Windows (`safeStorage`) dans le dossier de l'utilisateur ; les agents passent par l'outil de
  lecture de l'application. Rien de tout cela ne va dans le dépôt ni dans l'environnement des
  agents.
- **Lecture seule sur les bases** : l'outil refuse tout ce qui n'est pas un `SELECT` unique. La
  vraie garantie reste les droits du compte SQL saisi. Lire une base par l'outil ne demande
  jamais l'accord ; écrire est toujours refusé.
- **Une commande sur un serveur attend toujours l'accord de Damien**, quel que soit le mode réglé
  (`src/main/serveurs/` ; le motif `serveur` l'impose dans `src/main/accords/mode.ts`) : il lit la commande exacte, le serveur et le
  compte. Ce qui ne se lirait pas (caractères invisibles, longs blancs, plus de 2 000 caractères)
  est refusé avant la demande. Un serveur a un ou plusieurs comptes, chacun avec son mot de passe,
  chiffré comme ceux des bases ; les agents voient le nom du serveur et des comptes, ni l'adresse ni
  les mots de passe. La clé du serveur se reconnaît une fois, dans la page Serveurs, et elle est
  exigée avant tout envoi de mot de passe. Pas d'outil pour un agent en lecture seule ni dans une
  discussion. `ssh`, `scp`, `plink` et l'accès à distance de PowerShell lancés depuis un shell
  prennent le même motif (`regles.ts`) ; un script qui ouvre lui-même une session n'est pas vu. La
  vraie garantie reste les droits du compte saisi.
- **Une clé API ne se montre jamais** (`src/main/cles-api/`, Réglages > Clés API) : chiffrée comme les mots
  de passe, elle signe l'appel de l'agent (outils `mcp__api__lire` et `mcp__api__envoyer`) et ne part que
  vers l'adresse pour laquelle Damien l'a donnée, sans suivre de redirection ; la réponse en est nettoyée.
  L'agent choisit le chemin, jamais le site ; un chemin qui porte le nom d'une base protégée est refusé. Une clé est en lecture seule tant que Damien n'a pas coché
  « Écriture » ; un envoi suit ensuite le mode d'accord (motif `api`). Les sites interdits du navigateur le
  sont aussi ici. L'adresse de ce poste (`localhost`) est refusée : un programme lancé par un agent y
  recevrait la clé. Ni un agent en lecture seule, ni une discussion, ni une session n'ont cet outil, et un
  agent ne propose pas de clé. Les services connus sont dans `src/shared/services-api.ts`. Le jeton des
  PR (Dépôts Git) reste à part : les agents n'y ont aucun accès.
- **Récupérer un dépôt par son lien** (`src/main/projets/clonage.ts`, `lien.ts`) : au clic de Damien, avec
  l'authentification du Git du poste. Seuls `http(s)` et `ssh` sont acceptés, sans identifiant dans le lien.
  Un dépôt récupéré dont les réglages Claude Code agiraient sans accord (hooks, serveurs d'outils, droits, commandes d'une skill :
  `reglages-du-depot.ts`) n'est importé qu'après que Damien les a lus.
- **Modifier un fichier depuis le panneau** (`src/main/fichiers/arborescence.ts`) : au clic de Damien, dans
  le projet seulement ; aucun outil d'agent n'y mène. Un fichier changé entre-temps par un agent n'est pas
  écrasé : l'écran demande lequel garder. Les fins de ligne et l'encodage sont gardés ; un fichier qu'on ne
  saurait pas réécrire à l'identique reste en lecture. Un brouillon vit en mémoire : fermer demande
  confirmation.
- **Les règles du poste restent actives** : chaque séance de travail charge les réglages
  utilisateur de Claude Code (`CLAUDE.md`, hooks, skills). L'application n'en copie aucune.
- **Garde-fous intégrés à l'application** (`src/main/accords/garde-fous.ts`, appelé par le hook
  de `seance.ts`), repris des hooks personnels de Damien pour un poste qui ne les a pas. Ils
  portent sur les commandes Bash et PowerShell, par refus net : secret probable dans ce que
  `git commit` ou `git push` enverrait (diff, nouveaux fichiers ajoutés), et écriture vers une
  base protégée. Un contrôle qui ne s'exécute pas refuse. Les noms des bases protégées sont
  propres au lieu de travail : ils vont dans `<données>\garde-fous.json` (hors de Git, lu à
  chaque tour, absent = aucune base ; illisible = toute commande refusée), modèle générique dans
  `docs/garde-fous.exemple.json`. Non repris : push forcé et `reset --hard` (déjà dans
  `regles.ts`), commit sur `main` et ligne de co-auteur (habitudes de Damien). Si un hook du
  poste tourne aussi, le refus l'emporte.
- **Le dossier de données de l'application est protégé** (`src/main/accords/dossier-donnees.ts`).
  Les agents lisent tout le poste ; restent refusées l'écriture dans le dossier de données et la
  lecture des fichiers des connexions, des serveurs, des jetons de dépôt et des clés API, et des sessions du
  navigateur (`Partitions\`, chiffrées par `electronFuses` dans l'installeur). Le dossier contient les fiches de l'équipe et les réglages
  des accords ; une commande qui le cite est refusée, car elle peut écrire. Le refus est net,
  sans demande d'accord. Une commande est aussi refusée quand elle contient une racine de type
  AppData (`appdata`, `roaming`, `GetFolderPath`, `SpecialFolder`, ou un dossier courant sous
  AppData) et le nom du dossier de l'application (`OfficeWorking`) hors d'un chemin absolu
  littéral : `cd $env:APPDATA; … OfficeWorking\donnees\x`. `~` et `$HOME` seuls n'en font pas
  partie (le dossier vit sous AppData : `cd ~/projets/OfficeWorking` passe). Faux refus connus :
  `OfficeWorking` cherché comme un mot à côté de `APPDATA`, un dépôt voisin écrit en relatif ;
  l'agent passe par `Grep`/`Read`. C'est un filet, pas une frontière (chemin construit à
  l'exécution, joker, lien, `cd` d'une commande précédente, script lancé).
- **La configuration de Claude Code est interdite en écriture**
  (`src/main/accords/config-claude.ts`), car elle est chargée à chaque séance (`settingSources`)
  et fixerait les droits des agents : tout `~/.claude/` (ou `CLAUDE_CONFIG_DIR`),
  `~/.claude.json`, et, dans n'importe quel dossier, `.claude/settings.json` et
  `.claude/settings.local.json`. Refus net, message distinct. Le `CLAUDE.md` d'un projet et le
  reste de son `.claude` (agents, commands) restent modifiables ; la lecture est permise (par
  `Read`, pas par une commande). Mêmes limites de filet.
- **Un agent en lecture seule** (clé de fiche `lectureSeule`, case dans la page Équipe) ne
  modifie rien, et c'est l'outillage de sa séance qui le garantit
  (`src/main/seance/outils-integres.ts`), pas seulement sa consigne. Il n'a pas le serveur
  `bases` (`src/main/seance/outils.ts`) : il garde `WebSearch` et `WebFetch`, par lesquels une
  page piégée aurait pu faire sortir le résultat d'une requête.
- **Une session (tous les projets) n'a rien qui sorte du poste** : lecture de fichiers et de
  l'application, sans web, ni base, ni serveur, ni outil d'équipe, quelle que soit la fiche de
  l'agent (profil `transverse`, `seance.ts`, `moyensTransverses` dans `conduite.ts`). Les fils
  qu'il lit peuvent contenir le résultat d'une requête ou une consigne piégée. Un chemin réseau y
  est refusé sur son texte, avant toute résolution (`accords/chemin-reseau.ts`, comme dans un
  salon), sauf un projet importé depuis un partage ; un lien vers le web y montre son adresse sans
  s'ouvrir au clic. Importer un dossier trop large (le profil Windows) l'ouvrirait à cet agent.
- **Les outils qui agissent hors de l'application** (tâches planifiées, déclencheurs distants)
  sont retirés aux agents.
- **Un agent ne se donne pas de connaissances** : le chef d'équipe crée un agent sans ; elles se
  décident dans la fiche, par Damien.
- **La fenêtre n'a ni Node ni `ipcRenderer`** : isolation du contexte, bac à sable, pas de
  contenu distant. Le navigateur et les pages du panneau sont des vues à part (`WebContentsView`),
  sans passerelle, chacune dans sa propre session.
- **Le navigateur conduit par un agent** (`src/main/navigateur/`) : un serveur de ce poste
  (`localhost`) est libre ; un autre site suit le mode d'accord (motif `site`) : sans demande en
  automatique (décision de Damien du 29/12/2026), une fois par fil et par site sinon. Restent
  interdits dans tous les modes (`interdits.ts`) les sites de `sitesInterdits` dans
  `<données>\garde-fous.json` et ceux dont l'adresse porte le nom d'une base protégée : **sans ce
  fichier, aucun site n'est interdit**, et c'est le choix de Damien (29/12/2026). Pendant et après une action d'agent, une garde (`vues.ts`)
  arrête avant la visite toute page et tout cadre non permis ; elle se retire dès que Damien clique,
  tape ou navigue lui-même. L'agent n'écrit pas dans un champ de mot de passe. Un projet n'a qu'une page
  pour tous ses agents : leurs actions se suivent, et un numéro d'élément ne vaut que pour l'agent
  qui a lu la page en dernier. Ni un agent en
  lecture seule ni une session n'ont cet outil. Rien ne sépare un clic anodin d'un clic qui valide :
  la garantie reste les droits du compte ouvert dans le navigateur.
- **Une page du projet** (maquette) ne charge que du projet et d'une liste fermée de sites
  (`SITES_DES_MAQUETTES`) ; ses scripts n'ont pas le réseau.
- **Commiter, pousser, ouvrir et fusionner une PR** (`src/main/depot/`) se fait au clic de Damien,
  jamais par un outil d'agent. Un jeton par site de dépôt, saisi dans les Réglages, chiffré comme les
  mots de passe. Jamais de commit sur la branche principale ni de push en force, ni de push quand Git
  enverrait ailleurs que vers le dépôt affiché (`pushurl`).
- **Un terminal sur un serveur est à Damien seul** (`src/main/serveurs/terminaux.ts`,
  `terminal-distant.ts`) : il l'ouvre depuis la page Serveurs, avec un compte enregistré, en onglets, à
  la manière de MobaXterm ; il reste ouvert quand on change d'écran, et fermer l'application demande
  confirmation. La clé du serveur est exigée comme pour une commande, le mot de passe ne va pas à la
  fenêtre. Un collage de plusieurs lignes se lit et se confirme (`terminal/collage.ts`) : un agent peut
  écrire dans le presse-papiers. Aucun outil d'agent n'y mène, n'en lit la sortie ni ne sait qu'il existe.
- **Une automatisation a un seul fil**, qui garde ses dix derniers passages
  (`src/main/automatisations/fil.ts`) ; chaque passage part d'une session neuve et reçoit les comptes
  rendus précédents comme des données. Un passage attend si Damien discute dans le fil.
- **Remplir l'application par un agent** (`src/main/remplissage/`, serveur d'outils `remplissage`) :
  un espace s'enregistre aussitôt, même en mode `demander` : il ne donne aucun droit. Un projet à importer, les commandes du
  Run, une connexion, un serveur et une automatisation se **proposent** : une carte dans le fil, que
  Damien complète et enregistre, quel que soit le mode d'accord. Un mot de passe ne passe jamais par
  l'agent ; les commandes du Run tournent hors des accords ; une automatisation part sans personne.
  Les cases de droits et de certificat restent à leur valeur par défaut, quoi que l'agent demande.
  Ce que Damien valide est ce qu'il lit : caractères invisibles, longs blancs, adresses en alphabet
  étranger et dossiers du réseau sont refusés avant la carte (`propositions.ts`). Une mission ne
  propose rien : son fil disparaît de la colonne. Ni le mode d'accord, ni les jetons, ni les
  garde-fous n'ont d'outil. `lire_application` rend des
  noms, jamais une adresse. Ni un agent en lecture seule, ni une session n'ont ces outils.
- **Le coffre Obsidian est lu, jamais modifié** (`src/main/obsidian/`), à chaque ouverture d'une fiche.
  La fiche d'un projet est la note qui cite son dossier dans `depots`, sinon celle qui porte son nom.
  Ce qu'elle dit (adresses comprises) va à la fenêtre, jamais à un agent par l'application.
- **Une automatisation est en lecture seule par défaut** (`src/main/automatisations/`), quelle que
  soit la fiche de l'agent, et sans web sauf case cochée ; son fil le reste ensuite. Elle ne s'enregistre que par Damien (un agent peut la préparer), tourne
  application ouverte, une à la fois ; un passage manqué n'est pas rattrapé.
- **Le dépôt est lisible par d'autres** : aucun nom de serveur, adresse, chemin réseau ni nom de
  produit de sécurité de la clinique dans un fichier suivi, y compris dans `equipe/`.
- **`equipe/claude.md` est une fiche d'agent, pas un fichier d'instructions.** Sous Windows,
  Claude Code le lirait comme le `CLAUDE.md` du dossier `equipe/` ; `.claude/settings.json`
  l'exclut (`claudeMdExcludes`). Ce réglage reste en place tant que la fiche porte ce nom.

## Accords

Le mode d'accord se règle dans l'application (`src/main/accords/mode.ts`). L'accord lui-même
suit le mode réglé dès le tour suivant (hook et `arbitrer`, `src/main/seance/seance.ts`). Le
texte que lit l'agent (`consigneAccords`, `src/main/seance/consignes.ts`) ne change que dans un
fil neuf : un fil en cours garde la consigne de son premier tour, car son prompt système est
figé (`snapshot`).

| Mode | Ce qui attend l'accord de Damien |
|---|---|
| `automatique` (par défaut) | rien, sauf une commande sur un serveur : supprimer, toucher à une base, aller sur un site web, modifier une interface, changer l'équipe et ce qu'une règle du poste soumettrait à accord partent sans question, comme le mode auto de Claude Code |
| `tout_sauf_sensible` | supprimer, toucher à une base, modifier une interface sans qu'il l'ait demandé ; aller sur un site avec le navigateur ; envoyer à un service avec une clé API (motif `api`) ; créer ou modifier un agent (motif `equipe`) ; une mission qui modifie l'interface, confirmée au départ ; une commande que les règles ne savent pas lire (`src/main/accords/regles.ts`), traitée comme une suppression possible ; un outil que les règles ne connaissent pas |
| `demander` | chaque action |

Toujours refusé, quel que soit le mode, sans demande : l'écriture dans le dossier de données de
l'application, la lecture des fichiers des connexions, des serveurs, des jetons, des clés API et des sessions du navigateur, un
site interdit au navigateur des agents, l'écriture dans la
configuration de Claude Code, toute écriture par l'outil de base, ce que les garde-fous intégrés et les hooks du poste
bloquent. Accepter ou refuser une fiche de l'équipe de départ passe par l'interface, jamais par
un outil d'agent.

## Équipe

- Application de bureau, ce poste seulement. L'équipe est globale et s'affecte aux projets. Les
  agents n'ont pas de mémoire : un rôle et une manière de réagir fixes.
- Six agents de départ (décisions des 23 et 28/12/2026) : Claude (chef d'équipe), Jim et Léa (développeurs
  généralistes), Ryan (sécurité : failles et CVE vérifiées dans les sources à jour, jamais de
  mémoire ; avis sur le risque et la conformité ; reçoit `equipe/connaissances/clinique.md`), Oscar
  (partenaire de réflexion, en lecture seule), Pam (vue d'ensemble de tous les projets, en lecture
  seule ; fiche `equipe/accueil.md`). Le chef fait lui-même l'interface, les bases, la
  rédaction et les tests, avec ses skills.
- La sécurité du code se relit avec Ryan, qui donne aussi l'avis de gouvernance avant une mise en
  production à la clinique. C'est un contrôle de sécurité : il reste, quel que soit le
  fonctionnement de l'équipe. Le chef relit la propreté et la maintenabilité du code.
- Chaque agent a son modèle et son effort, réglés par Damien dans la page Équipe ; les valeurs
  de départ sont dans les fiches (`equipe/*.md`) : Sonnet 5.6 pour Claude (le chef), Jim et
  Léa, Opus 5.6 pour Ryan et Oscar ; effort élevé. La liste
  (`MODELES_AGENT`, `src/shared/contrat.ts`) offre des versions précises et des alias (Opus,
  Sonnet, Fable), qui suivent la version choisie par le Claude Code embarqué dans le SDK : une
  nouvelle version de modèle demande d'abord un SDK qui la connaît. Le chef sur Sonnet
  vient du banc du 11/12 (`docs/decisions.md`) : au moins aussi bon qu'Opus en qualité de code
  et en rendu d'interface, pour moins de la moitié du coût. Les autres valeurs viennent d'un
  comparatif de séances seules du 07/12 (`docs/decisions.md`). Elles valent pour les agents de
  l'application, pas pour les sous-agents qui développent OfficeWorking.
- Une session (`src/main/transverse/`, section « Sessions » de la colonne, avec un « + ») parle de
  tous les projets. Pam la tient, ou le chef si elle n'est pas dans l'équipe : elle y lit les fils, les missions et l'état de tous les projets, et les fichiers des
  projets importés. Elle ne fait que discuter : elle n'écrit pas dans les autres fils. Son projet
  (`PROJET_TRANSVERSE_ID`) n'est pas dans la liste des projets, donc ni terminal ni Changes.
- On parle au chef d'équipe par défaut : ouvrir un projet ou un nouveau fil ne demande pas avec
  quel agent. Parler directement à un autre agent reste possible, en second choix.
- Délégation au cas par cas : le chef fait lui-même le travail courant. Une mission coûte cher
  (le collègue repart sans mémoire, relit le projet, puis le chef relit son compte rendu) : il
  en confie une pour un travail important et indépendant, la sécurité ou des pistes à mener en
  parallèle ; pas pour vérifier
  son propre travail. La même règle vaut pour les sous-agents (outil `Agent`) de chaque agent
  (`equipe/claude.md`, `src/main/seance/consignes.ts`).
- Comptes rendus : 10 lignes au plus, rubriques Fait / Preuve / Non vérifié / À décider quand
  elles ne sont pas vides, sans récit du travail.
- Le chef d'équipe tranche les questions courantes et ne pose que les vraies, groupées en un
  questionnaire numéroté avec sa recommandation (`poser_questionnaire`).
- Vérification : quand il a confié une mission, le chef lit la sortie brute que l'agent fournit
  au lieu de tout relancer, avec une seule vérification complète par lot après fusion ; une
  correction de sécurité se revérifie une par une. Les changements d'un même fichier vont dans
  une seule mission ; des missions sur des fichiers différents partent en parallèle, chacune
  dans un `git worktree`.
- Publication sans demande : le chef relit ce que livrent les agents ; s'il le juge bon, il
  fusionne dans `main`, pousse et publie la version par une étiquette `v<version>`, puis la copie
  sur le Gitea (`npm run copier-sur-gitea`).
- Premier lancement : une installation neuve démarre avec le chef seul ; la personne coche ses
  agents ou décrit son métier au chef, qui pré-coche une équipe (rien n'est enregistré sans
  elle). Fermer sans choisir garde le chef seul, l'écran revient au démarrage suivant.
- Salons : le chef modère, coupe ce qui dévie et va droit au but ; les agents s'interpellent
  avec `@Prénom` ; un nombre de tours limité rend la main à Damien.
- Message pendant le tour d'un agent : il attend la fin du tour dans la file, sauf « Envoyer
  maintenant » (Ctrl+Entrée), qui le remet à l'agent à sa prochaine étape, sans arrêter son
  travail (`src/main/seance/entree.ts`, fils directs). Arrêter un fil coupe net son tour et
  les missions qu'il a confiées ; le fil se reprend ensuite.
- Bases (SQL Server) et serveurs (SSH) : comptes et mots de passe saisis dans l'application.

## Interface

- Pas de vue du bureau en pixel art ni de personnages : retirés le 29/12/2026 (« une distraction peu
  utile »). `window.bureau` est le nom de la passerelle, sans rapport.
- Un rendu d'après une image de Damien se fait dans la session qui voit l'image, pas par un
  sous-agent, et se montre en capture avant la mise à jour.
- Mode sombre voulu ici, avec le choix clair, sombre ou comme Windows ; le sombre reprend la
  palette Gruvbox « dark soft » (`styles/jetons.css`). C'est propre à cette application : les
  applications de la clinique n'ont pas de mode sombre.
- Usage dans l'application : dépense du jour au tarif de l'API dans la colonne, détail par
  modèle et par agent dans une modale, roue des 5 heures dans la saisie
  (`src/renderer/src/usage/`).
- Pas d'artifact web : les livrables restent dans le dépôt.
- Logo de l'application (`resources/logo.svg`, puis `node scripts/icones.mjs` pour les icônes) : « OW »,
  un O bleu et un W en quatre capsules colorées qui se superposent, avec un contour blanc, à la
  manière du navigateur Cra. Verre discret, comme l'icône Photos d'Apple : couleurs presque planes, liseré
  fin, pas de reflet brillant. Pas de carré derrière. Cela vaut pour le logo, pas pour l'interface.
- Police : **SF Pro Display**, installée sur le poste. Sa licence interdit de la distribuer : jamais
  dans le dépôt ni dans l'installeur, publics ; sans elle, Inter prend le relais. Formes, espacements
  et graisses : règles de design de Damien du 29/12/2026 (`docs/decisions.md`), portées par
  `styles/jetons.css` : rayon 4, 6, 8, 12 ou 16 selon la taille du composant, espacements 4, 8, 12,
  16, 24, 32, 48, icônes au trait de 1.75, pas de pilule.
- L'interface s'inspire de Raycast Agents (décision du 18/12/2026), avec la palette de la
  clinique : fil d'Ariane « Projet › Fil », bulle pour les
  messages de l'utilisateur, une phrase par tour d'agent (`pages/fil/resume-tour.ts`) et la
  carte des fichiers modifiés. Le panneau de droite d'un fil (`src/renderer/src/panneau/`),
  fermé à l'ouverture d'une discussion sauf dans un espace qui a son outil, s'ouvre en outils, à la
  manière de Paradev : Terminal (PowerShell de l'utilisateur, jamais offert aux agents, plus un
  onglet par commande de Run ; il reste en vie, masqué), Navigateur, Mobile (le navigateur sur un
  appareil à choisir), Changes (copies de travail Git, diff, commit, push et PR), Fichiers, Page
  (maquettes du projet). « Montrer un élément » joint à la saisie l'élément cliqué dans une
  page, avec sa photo. Partager = copier le lien de la branche ou ouvrir sa page de
  comparaison sur GitHub ou le Gitea (`src/main/changements/liens.ts`) : sans serveur, rien
  d'autre ne sort du poste. Le tableau de bord porte un calendrier de contributions.
  Ctrl+K ouvre la palette (fils, commandes, messages : `recherche/commandes.ts`) ; les
  raccourcis sont dans `coquille/raccourcis.ts`. Sous un fil, la colonne ne montre que les
  missions en cours et celle qu'on lit ; le menu du fil (`pages/fil/MenuFil.tsx`) mène à toutes,
  aux branches et au panneau.
- Colonne de gauche : pas d'Accueil dans le menu (la route `/` reste l'écran d'ouverture) ;
  Automatisations, Sessions, puis Projets avec une loupe pour chercher et trier. Devant chaque
  fil, un signe dit son état (`moteur/fils-lus.ts`, `components/SigneFil.tsx`), à la manière de
  Paradev : rouge, il attend Damien (accord, questionnaire, « À décider », échec) jusqu'à sa réponse ;
  grille animée, un agent y travaille, missions comprises ; vert, fini et pas lu ; gris, lu et rien en
  cours. Le point devient une icône pour un fil dont le Run tourne, une automatisation ou une session.
  L'agent n'est montré à droite que si ce n'est pas le chef. En bas, Usage et Équipe restent deux
  encadrés plus clairs que la colonne.
- **Espaces d'un projet** (`src/main/espaces/`) : un groupe de fils avec sa couleur, en barre à
  gauche de ses lignes, et l'outil que le panneau ouvre avec eux. Dans un espace « Page », l'agent
  montre ses propositions de design à droite au lieu de les décrire (`consigneDeLEspace`) ; comme
  toute consigne, elle ne vaut que pour un fil commencé dans l'espace.
- **Fiche du projet** (`src/renderer/src/obsidian/`) : un clic sur le nom du projet dans l'en-tête d'un
  fil, ou « Serveur et bases… » dans le menu du projet, montre ses serveurs, ses bases et son état,
  tirés du coffre relié dans les Réglages. Sans fiche, un bouton la fait créer par le chef.
- **Bouton Run** dans l'en-tête d'un fil (`lancement`) : lance le projet en local, chaque commande
  dans son terminal, puis ouvre le navigateur sur l'adresse annoncée. Une commande qui s'arrête
  seule garde son onglet, avec ce qu'elle a écrit, jusqu'au prochain Run. Commandes trouvées dans le
  projet, ou écrites par Damien.
- **Titre d'un fil** : le sujet en quelques mots, demandé au modèle Haiku après le premier message
  (`src/main/seance/titre.ts`, compté dans l'usage) ; le début du message en attendant, ou si l'appel
  échoue. Un titre écrit par Damien n'est jamais remplacé.
- Pas de barre de titre ni de boutons Windows : la fenêtre porte ses propres pastilles à la manière
  de macOS (`coquille/BoutonsFenetre.tsx`, domaine `fenetre` du contrat), à droite et dans l'ordre
  de Windows. Les cartes montent jusqu'en haut ; leur barre (`BarreDuHaut`, classe `zone-tirable`)
  sert à déplacer la fenêtre : ce qui s'y clique doit s'en exclure (`theme.css`).
- Saisie d'un fil : le texte sur toute la largeur, les réglages et les boutons dessous, comme dans
  l'extension Claude Code de VS Code.
- Appareils imités (`panneau/cadres/`, `ZoneWeb.tsx`) : la page s'affiche dans la coque de l'appareil,
  entre une barre d'état et une bande de retour à l'accueil, de la couleur de la page. Images tirées
  de `device_frame` (MIT, `resources/licences/`) ; en ajouter une demande une licence qui permet de la
  distribuer, car l'installeur est public.
- Images vues par un agent (`src/main/seance/images-vues.ts`) : toute image qu'un outil lui montre
  (fichier lu, photo d'une page) est copiée dans le dossier temporaire, 7 jours ou jusqu'à la suppression du fil ; sa ligne du journal
  s'ouvre au clic, avec une vignette pendant le travail, pour que Damien l'arrête à temps.
- Images dans un fil (`components/TexteRiche.tsx`, `VignetteImage.tsx`) : vignette pour une image
  du disque citée par son chemin complet, agrandie au clic ; lue par le moteur
  (`src/main/fichiers/image.ts`), jamais depuis le web ni le dossier de données.
- Une seule fenêtre par dossier de données : un second lancement ramène la première. Fermer ou
  redémarrer demande confirmation quand un agent travaille ou qu'un message attend dans la file
  (`src/main/fermeture.ts`).
- La passerelle ne répond qu'à la page de l'application (`src/main/page-attendue.ts`).

## Changer les consignes ou le fonctionnement de l'équipe

Un changement de consignes est une hypothèse, pas un gain : il se mesure avant d'être gardé.
Le banc `scripts/banc-equipe/` rejoue des demandes réelles par l'application, sur une copie
jetable du dépôt, et relève la réussite, le coût, la durée, les missions et les sous-agents
(`scripts/banc-equipe/LISEZMOI.md`). Critère principal : le coût par tâche réussie. Un
changement à la fois, comparé à la référence sur les mêmes tâches et mesurée sur le même poste ;
un gain plus petit que l'écart entre deux passes de la référence ne prouve rien. Les résultats
sont dans `docs/banc-equipe/`, les essais à mener dans `docs/banc-equipe/essais.md`. Les
décisions et leur date vont dans `docs/decisions.md`, pas ici : ce fichier ne garde que ce qui
est en vigueur.
