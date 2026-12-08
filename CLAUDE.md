# OfficeWorking

Application de bureau (Windows) pour piloter une équipe d'agents Claude Code sur les projets
locaux du poste : projets, discussions avec chaque agent, salons entre agents, vue du bureau en
pixel art, tableau de bord. Projet personnel de Damien, destiné à être confié plus tard à un
stagiaire ou un alternant. Le reste à faire est dans `docs/reste-a-faire.md`.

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
une route comme `/bureau` en chemin Windows.

### Vérifier en vrai

Hors version installée, cinq variables d'environnement pilotent l'application
(`src/main/index.ts`, `src/main/mise-a-jour/mise-a-jour.ts`) :

| Variable | Effet |
|---|---|
| `OFFICEWORKING_DONNEES` | dossier de données de remplacement, pour ne pas toucher aux vraies |
| `OFFICEWORKING_ROUTE` | écran ouvert au lancement, par exemple `/bureau` |
| `OFFICEWORKING_CAPTURE` | fichier PNG écrit après 4 s, puis l'application se ferme |
| `OFFICEWORKING_SCENARIO` | script joué dans la fenêtre (il a `window.bureau`) ; `console.log('SCENARIO_FIN')` ferme l'application, après la capture si elle est demandée |
| `OFFICEWORKING_MAJ_ESSAI` | adresse d'un dépôt de remplacement (`http://hote:port/proprietaire/depot`) : active la recherche de mises à jour, inactive sinon hors version installée |

Après `npx electron-vite build`, lancer `npx electron .`. Un scénario qui appelle
`fils.envoyer` lance un vrai tour d'agent : il consomme l'abonnement. Avec une capture ou un
scénario, la fenêtre reste cachée et se dessine hors écran (`offscreen`) : environ 40 images/s,
la simulation du bureau tourne à vitesse normale, `requestAnimationFrame` s'utilise tel quel.

### Mises à jour automatiques

Les versions sont publiées sur GitHub. La version installée interroge l'API GitHub du dépôt
(`releases/latest`, adresse figée à la construction depuis `OFFICEWORKING_MAJ_DEPOT` de
`local.env`, de la forme `https://github.com/proprietaire/depot`), puis laisse electron-updater
lire `latest.yml` et télécharger l'installeur joint à cette version. Le dépôt doit rester public :
l'application lit sans jeton. Recherche au démarrage puis toutes les 4 h ; installation à la
fermeture ou sur « Redémarrer ».

Publier : depuis le dossier principal, sur `main` à jour et propre, version de `package.json`
changée, `GITHUB_JETON` dans `local.env` (jeton à grain fin, limité au dépôt, droit « Contents »
en écriture) : `npm run publier` (`-- --essai` construit et liste ce qui partirait, sans rien
envoyer). Pour vérifier le mécanisme sans rien installer : servir un faux dépôt (API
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
  - `equipe`, `projets`, `fils`, `missions`, `salons`, `canal`, `accords`, `connexions`,
    `tableau-de-bord`, `reglages`, `poste` (vérification du poste : Claude Code installé et
    connecté, règles du poste ; lecture seule, la connexion n'est vue que par la présence de son
    fichier, jamais lu).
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
  lecture SQL, tour de parole, déplacements du bureau, synthèse de consommation).

## Règles propres au projet

- **Un agent ne voit jamais un mot de passe.** Les connexions aux bases sont chiffrées par
  Windows (`safeStorage`) dans le dossier de l'utilisateur ; les agents passent par l'outil de
  lecture de l'application. Rien de tout cela ne va dans le dépôt ni dans l'environnement des
  agents.
- **Lecture seule sur les bases** : l'outil refuse tout ce qui n'est pas un `SELECT` unique. La
  vraie garantie reste les droits du compte SQL saisi.
- **Les règles du poste restent actives** : chaque séance de travail charge les réglages
  utilisateur de Claude Code (`CLAUDE.md`, hooks de `custom-agent`). L'application n'en copie
  aucune.
- **Les garde-fous de `custom-agent` sont aussi dans l'application**, pour un poste qui ne les
  a pas (`src/main/accords/garde-fous.ts`, appelé par le hook de `seance.ts`), sur les commandes
  Bash et PowerShell, par refus net : secret probable dans ce que `git commit` ou `git push`
  enverrait (diff, nouveaux fichiers ajoutés), et écriture vers une base protégée. Un contrôle
  qui ne s'exécute pas refuse. Les noms des bases protégées sont propres au lieu de travail : ils
  vont dans `<données>\garde-fous.json` (hors de Git, lu à chaque tour, absent = aucune base ;
  illisible = toute commande refusée), modèle générique dans `docs/garde-fous.exemple.json`.
  Non repris : push forcé et `reset --hard` (déjà dans `regles.ts`), commit sur `main` et ligne
  de co-auteur (habitudes de Damien). Si le hook du poste tourne aussi, le refus l'emporte.
- **La fenêtre n'a ni Node ni `ipcRenderer`** : isolation du contexte, bac à sable, pas de
  contenu distant.
- **Le dépôt est lisible par d'autres** : aucun nom de serveur, adresse, chemin réseau ni nom de
  produit de sécurité de la clinique dans un fichier suivi, y compris dans `equipe/`.

## Choix de sécurité à confirmer par Damien

Ajoutés le 04/12/2026 après une relecture de sécurité, sans demande de sa part :

- **Changer l'équipe demande l'accord** (motif `equipe`) : quand le chef d'équipe crée ou
  modifie un agent, Damien lit la fiche avant qu'elle soit enregistrée. Les consignes d'un agent
  valent pour toutes ses séances : un texte piégé lu dans un projet ne doit pas pouvoir s'y
  installer.
- **Une mission qui modifie l'interface se confirme au départ** : c'est Damien, pas le chef
  d'équipe, qui dit qu'un changement d'interface a été demandé.
- **Dans le doute, l'accord est demandé** : une commande que les règles ne savent pas lire
  (`src/main/accords/regles.ts`) est traitée comme une suppression possible.

Ajoutés le 07/12/2026 après la revue avant le push, sans demande de sa part :

- **Décision de Damien (08/12/2026) : les agents lisent tout le poste ; restent refusés
  l'écriture dans le dossier de données de l'application et la lecture du fichier des
  connexions** (`src/main/accords/dossier-donnees.ts`). Le dossier contient les fiches de
  l'équipe et les réglages des accords ; une commande qui le cite est refusée, car elle peut
  écrire. Le refus est net, sans demande d'accord. Une commande est aussi refusée quand elle
  contient une racine de type AppData (`appdata`, `roaming`, `GetFolderPath`, `SpecialFolder`, ou
  un dossier courant sous AppData) et le nom du dossier de l'application (`OfficeWorking`) hors
  d'un chemin absolu littéral : `cd $env:APPDATA; … OfficeWorking\donnees\x`. `~` et `$HOME` seuls
  n'en font pas partie (le dossier vit sous AppData : `cd ~/projets/OfficeWorking` passe). Faux
  refus connus : `OfficeWorking` cherché comme un mot à côté de `APPDATA`, un dépôt voisin écrit
  en relatif ; l'agent passe par `Grep`/`Read`. Un filet, pas une frontière (chemin construit à
  l'exécution, joker, lien, `cd` d'une commande précédente, script lancé).
- **Configuration de Claude Code interdite en écriture** (`src/main/accords/config-claude.ts`),
  car elle est chargée à chaque séance (`settingSources`) et fixerait les droits des agents :
  tout `~/.claude/` (ou `CLAUDE_CONFIG_DIR`), `~/.claude.json`, et, dans n'importe quel dossier,
  `.claude/settings.json` et `.claude/settings.local.json`. Refus net, message distinct. Le
  `CLAUDE.md` d'un projet et le reste de son `.claude` (agents, commands) restent modifiables ;
  la lecture est permise (par `Read`, pas par une commande). Mêmes limites de filet. `~/.claude.json`
  (serveurs MCP de l'utilisateur) est ajouté par le chef d'équipe : même risque.
- **Un agent en lecture seule n'a pas le serveur `bases`** (`src/main/seance/outils.ts`) : il
  garde `WebSearch` et `WebFetch`, par lesquels une page piégée aurait pu faire sortir le
  résultat d'une requête.
- **Un outil que les règles ne connaissent pas demande l'accord**, et les outils qui agissent
  hors de l'application (tâches planifiées, déclencheurs distants) sont retirés aux agents.
- **Un agent ne se donne pas de connaissances** : le chef d'équipe crée un agent sans ; elles se
  décident dans la fiche, par Damien.

## Décisions de Damien (04/12/2026)

- Application de bureau, ce poste seulement. Équipe globale, affectée aux projets.
- Agents sans mémoire : un rôle et une manière de réagir fixes.
- Mode d'accord par défaut : tout part sans question, sauf trois familles qui demandent son
  accord, présentées par le chef d'équipe : **supprimer**, **toucher à une base de données**,
  **modifier une interface sans qu'il l'ait demandé**.
- Salons : le chef d'équipe modère, coupe ce qui dévie et va droit au but ; les agents peuvent
  s'interpeller avec `@Prénom` ; un nombre de tours limité rend la main à Damien.
- Bases : SQL Server, identifiant et mot de passe saisis dans l'application.
- Bureau en pixel art dessiné par le code d'abord ; un pack de sprites pourra le remplacer.
- Ambiance « The Office », mais décor et personnages originaux.
- Pas d'artifact web : les livrables restent dans le dépôt.

## Décisions de Damien (07/12/2026)

- **Mode sombre voulu dans cette application**, avec le choix clair, sombre ou comme Windows. Le
  sombre reprend la palette Gruvbox « dark soft » de son éditeur (`styles/jetons.css`). La
  règle « pas de mode sombre » de `conventions/design.md` reste vraie pour les applications de la
  clinique ; ici, ce fichier prime.
- **On parle au chef d'équipe par défaut** : ouvrir un projet ou un nouveau fil ne demande pas
  avec quel agent. Parler directement à un autre agent reste possible, en second choix.
- **Chaque agent a son modèle et son effort**, réglés par Damien dans la page Équipe.
- Le personnage de Damien dans le bureau lui ressemble : homme brun, coupe dégradée très courte.
- **Le plan du bureau reprend la disposition de l'open space de la série The Office** (accueil,
  îlots de bureaux, bureau du directeur, salle de réunion, cuisine, annexe, salle de pause),
  d'après deux plans montrés par Damien. Cela remplace « décor original » du 04/12/2026 pour la
  disposition. Choix de Claude, à confirmer : ni le nom ni le logo de la série ou de son
  entreprise dans l'application, et les deux plans, qui ont des auteurs, ne vont pas dans le dépôt.
- **Des agents portent un prénom de la série**, avec le personnage en pixel qui va avec et sa
  place dans le bureau (`src/renderer/src/bureau/figures.ts`) : Dwight (sécurité, ex-Karim), Jim
  (.NET, ex-Hugo), Pam (designer, ex-Inès, à l'accueil), Kelly (rédactrice, ex-Jeanne, à
  l'annexe), Kevin (SQL Server, ex-Sarah, à la comptabilité), puis Ryan (lot 5) et Oscar
  (lot 11). Claude, Léa et Tom gardent leur prénom. Les rôles et les consignes ne changent pas.
- **Deux agents pour la sécurité, qui connaissent la clinique** : Dwight devient RSSI
  (gouvernance, risque, conformité) ; Ryan, son alternant, est l'expert technique (failles,
  CVE vérifiées dans les sources à jour, jamais de mémoire). Tous deux reçoivent
  `equipe/connaissances/clinique.md`. Choix de Claude, à confirmer : le prénom Ryan et son
  personnage, la neuvième teinte « brun ».
- **Les agents ne demandent plus rien** : le mode d'accord par défaut est `automatique`
  (`src/main/accords/mode.ts`). Cela remplace, comme réglage par défaut, « tout part sans
  question, sauf trois familles » du 04/12/2026 : supprimer, toucher à une base, modifier une
  interface et changer l'équipe partent sans question. Restent refusés le dossier de données de
  l'application, toute écriture par l'outil de base et ce que les hooks du poste bloquent. Ce
  qu'une règle du poste soumet à accord (lecture hors du projet, par exemple) part aussi sans
  question, comme le mode auto de Claude Code (décision de Damien du 08/12/2026).
- **Disposition des bureaux validée sur capture** : des grappes de trois (deux bureaux en long
  où l'on se fait face, un troisième au bout) et un comptoir d'accueil en quart de cercle. Un
  rendu d'après une image de Damien se fait dans la session qui voit l'image, pas par un
  sous-agent, et se montre en capture avant la mise à jour.
- **Le bureau vit sans dépenser l'usage** : un agent marche jusqu'au poste d'un collègue pour
  lui confier une mission ou lui dire qu'elle est finie, et de petites phrases sortent pendant
  les pauses. Tout est écrit dans l'application (`bureau/echanges.ts`, `bureau/repliques.ts`) :
  aucun appel à Claude pour animer le bureau. Les phrases sont originales, pas des répliques de
  la série.
- **Usage dans l'application** : dépense du jour au tarif de l'API dans la colonne, détail par
  modèle et par agent dans une modale, roue des 5 heures dans la saisie
  (`src/renderer/src/usage/`).
- **Mobilier du bureau tiré d'un pack d'images libre**, en licence CC0 puisque les fichiers sont
  dans le dépôt ; les personnages restent dessinés par le code.
- **Modèles de l'équipe, à l'essai** : effort toujours élevé ; Sonnet pour ceux qui écrivent sur
  une mission cadrée (Jim, Léa, Kelly), Opus pour ceux qui cadrent ou vérifient (Claude, Dwight,
  Tom, Kevin, Pam). D'après `docs/comparatif-agents.html`. Exception à la règle globale « Opus
  pour écrire du code » : elle vaut pour les agents de l'application, pas pour les sous-agents
  qui développent OfficeWorking.

## Décisions de Damien (08/12/2026)

- **Effort élevé pour Jim et Léa, moyen pour Kelly** (décision du 08/12/2026, soir) : Jim et Léa
  sont les piliers du code ; Kelly exécute des missions cadrées ; élevé pour les autres. Pour
  économiser l'abonnement.
- **Publication sans demande** : le chef d'équipe relit ce que livrent les agents ; s'il le juge
  bon, il fusionne dans `main`, pousse et publie la version (`npm run publier`). Les lots
  suivants se fusionnent sans demander.
- **Le chef d'équipe tranche les questions courantes** et ne pose que les vraies, groupées en
  questionnaire (fiche `equipe/claude.md`).
- **La lecture d'une base par l'outil de l'application ne demande pas l'accord**, quel que soit
  le mode : seule l'écriture est refusée. Tranche le point de la revue du 07/12/2026.
- **Consignes des agents : moins de tours dans le vide** (08/12/2026, soir). Les consignes
  communes suivent le mode d'accord réglé (`consigneAccords`, `src/main/seance/consignes.ts`,
  recomposées à chaque tour). Comptes rendus de 10 lignes au plus (Fait / Preuve / Non vérifié /
  À décider) ; notes de suivi seulement pour un gros besoin ou un gros changement. Chef d'équipe
  (`equipe/claude.md`) : questionnaire groupé et numéroté avec recommandation ; il lit la sortie
  brute de l'agent au lieu de tout relancer, avec une seule vérification complète par lot après
  fusion (une correction de sécurité se revérifie une par une) ; une mission par fichier, en
  parallèle dans des `git worktree` ; sécurité du code à Ryan, Dwight pour la gouvernance avant
  une mise en production à la clinique.
- **Agents en lecture seule** (clé de fiche `lectureSeule`, case dans la page Équipe) : Oscar ne modifie rien, et l'outillage de sa séance de travail le garantit (`src/main/seance/outils-integres.ts`), pas seulement sa consigne. Il garde `WebSearch` et `WebFetch`, qui ne font que lire.
- **Premier lancement** : une installation neuve démarre avec le chef seul ; la personne coche
  ses agents ou décrit son métier au chef, qui pré-coche une équipe (rien n'est enregistré sans
  elle). Fermer sans choisir garde le chef seul, l'écran revient au démarrage suivant.
- **Décision de Damien (08/12/2026, soir) : le pôle développement se réduit à Jim et Léa,
  développeurs experts généralistes sur Sonnet ; Andy et Darryl quittent l'équipe de départ**
  (leurs personnages restent dans le bureau). Dix agents pour dix teintes.
- **Exception aux « phrases originales » du bureau** : les répliques du projet libre cubicle
  (licence MIT) sont reprises, adaptées en français (`bureau/repliques-cubicle.ts`, mention de
  licence en tête, crédit dans `bureau/planches/LICENCE.md`) ; la règle reste vraie pour la série.
