# Journal des décisions

Ce fichier garde qui a décidé quoi, quand et pourquoi. Il ne dit pas ce qui est en vigueur :
les règles en vigueur sont dans `CLAUDE.md`, à la racine. Quand deux entrées se contredisent, la
plus récente a remplacé l'autre.

Décisions remplacées, pour lire les entrées anciennes sans se tromper :

- « Tout part sans question, sauf trois familles » (04/12) : remplacé le 07/12 par le mode
  d'accord `automatique` par défaut. Les trois familles, l'accord pour changer l'équipe et la
  confirmation d'une mission d'interface ne valent plus que dans les deux autres modes.
- « Décor et personnages originaux » (04/12) : remplacé le 07/12 pour la disposition du bureau
  et pour les prénoms de sept agents, repris de la série.
- « Effort toujours élevé » (07/12) : remplacé le 08/12 (Kelly en effort moyen).
- Les anciens prénoms (Karim, Hugo, Inès, Jeanne, Sarah) et les numéros de lots ne désignent
  plus rien dans le code ; Andy et Darryl ont quitté l'équipe de départ le 08/12, Andy y est
  revenu le 11/12 comme relecteur de code.
- L'équipe de onze agents (08/12 et 11/12) : ramenée à cinq le 23/12. Dwight, Pam, Kelly, Kevin,
  Tom et Andy ne sont plus que des figurants du bureau.
- Jim n'est plus « .NET » ni Dwight « sécurité » : Jim et Léa sont développeurs généralistes,
  Dwight est RSSI, Ryan fait la sécurité technique.
- `conventions/design.md`, les hooks `custom-agent` et la règle « Opus pour écrire du code »
  viennent du poste de Damien à la clinique : ils ne sont pas sur tous les postes.

## 30/12/2026 — chaque version aussi sur le Gitea

Damien veut sur le Gitea la même version que sur GitHub, à chaque publication. Depuis que l'installeur se
construit sur GitHub, le Gitea ne recevait plus rien (dernière copie : 0.19.0). GitHub ne peut pas le
joindre : la copie part du poste, sans construire ni écrire l'installeur sur le disque, à cause de
l'antivirus. Les versions 1.0.0 à 1.2.0 sont rattrapées ; les plus anciennes restent sur GitHub seulement
(environ 260 Mo chacune).

## 29/12/2026 — fichiers modifiables, dépôt par son lien, clés API (1.2.0)

- Demandes de Damien : modifier et enregistrer depuis l'outil Fichiers, importer un projet Gitea en collant
  son lien, ranger des clés API (Planka, OVH, Gitea, Discord…) chiffrées comme les mots de passe.
- Une clé sert aux agents par un outil, comme une base : ils ne la voient pas. Lecture seule par défaut,
  écriture cochée clé par clé, plutôt qu'un accord à chaque appel, que le mode automatique ne demande pas.
- La phrase « Importer un dossier, c'est lui faire confiance » est retirée de la modale, à sa demande. Le
  fait reste vrai : les réglages Claude Code d'un projet importé s'appliquent aux agents qui y travaillent.
  Un dépôt récupéré par son lien vient d'ailleurs : si ses réglages lancent des commandes, ils se lisent
  avant l'import (relecture de Ryan du 30/12/2026). Les autres dépôts s'importent sans question.
- Le clonage laisse Git s'authentifier comme dans un terminal, sans se servir du jeton des PR.

## 29/12/2026 — coffre Obsidian et application remplie par les agents (1.1.0)

Damien veut lire dans l'application, pour chaque projet, sur quel serveur et sur quelles bases il est
installé, tiré de son coffre Obsidian ; et que tout dans l'application puisse être rempli par l'IA.
Le coffre est lu à chaque ouverture, sans copie ni écriture. Pour le remplissage, un agent enregistre
seul ce qui ne donne aucun droit (un espace) et prépare le reste, que Damien enregistre : un mot de
passe ne doit pas passer par l'agent, une commande du Run tourne hors des accords, une automatisation
part sans personne devant l'écran. Le mode d'accord et les jetons restent à lui seul.

## 28/12/2026 — un agent pour tous les projets

Damien veut un agent avec qui parler de tout ce qui est ouvert dans l'application, sans choisir de
projet. Pam revient pour cela, à l'accueil du bureau, où sa place et son personnage existaient déjà.
Sa fiche s'appelle `accueil` : l'ancienne fiche `pam` a été supprimée sur les postes déjà
installés, et un agent supprimé n'est plus proposé. Elle a un seul fil, « Tous les projets », en
tête de la colonne. Elle lit et répond, sans agir ni écrire dans les autres fils : un agent qui
voit tout et qui agirait partout serait la meilleure cible d'un texte piégé. Pour la même raison
son fil n'a ni web, ni base, ni serveur. Sonnet 5.6 en effort moyen : elle résume, elle ne code pas.

## 23/12/2026 — une équipe de cinq agents

Damien garde Claude, Jim, Léa, Ryan et Oscar. Sur 59 missions relevées, Jim et Léa en ont eu 46, Pam 9,
Tom 2, Kevin et Dwight une, Andy et Kelly aucune ; et Anthropic déconseille de découper une
équipe d'agents par métier, plus chère en jetons. Ryan reprend l'avis de gouvernance de Dwight ;
le chef reprend l'interface, les bases, la rédaction, les tests et la relecture du code. Les six autres
restent dans le bureau comme figurants, pour qu'il ne se vide pas. Leurs fiches sont dans
l'historique Git (version 0.17.0). Une équipe déjà installée garde ses agents : les retirer se fait
dans la page Équipe. Les nouvelles consignes n'ont pas été mesurées au banc.

## 23/12/2026 — saisie, boutons de la fenêtre et barre du haut

Trois demandes de Damien. La saisie s'inspire de l'extension Claude Code de VS Code : le nom du
modèle, sur la ligne du texte, le serrait et faisait naître une barre de défilement ; il passe
dessous. Les boutons de Windows deviennent des pastilles comme sur Mac ; elles restent à droite,
fermer au bout, pour garder l'habitude. Ce que l'on y perd : le menu de dispositions de Windows 11 au survol
du bouton agrandir (Win+Z et le glisser vers un bord restent). Les boutons « replier, chercher,
nouveau fil » étaient seuls dans une bande vide : la discussion monte à leur hauteur, et leur fond
gris disparaît.
Une discussion s'ouvre désormais panneau de droite fermé, à chaque fois ; il s'ouvre à la demande.
Le terminal ouvert reste en vie, masqué, quand on ferme le panneau ou qu'on passe à une autre
discussion du même projet : sinon, un serveur lancé là s'arrêterait sans prévenir. Il s'arrête en
changeant de projet ou en quittant les discussions.

## 23/12/2026 — version 0.16.0, contrôles sur GitHub

Le linter et les tests passent aussi sur GitHub, avant la construction de l'installeur : aucun
installeur ne se publie si l'un d'eux échoue. Les composants installés sur le poste sont incomplets
depuis le 22/12 et ne permettent plus de les y lancer.

## 22/12/2026 — images dans la conversation

Demande de Damien : voir les images directement dans le fil, sans qu'elles prennent toute la place,
et les agrandir au clic. Une image écrite `![légende](chemin complet)` s'affiche en vignette de
128 px de haut à sa place ; une image seulement citée par son chemin, sous le message (six au plus,
puis « + N »). La consigne des agents le leur dit ; elle ne vaut que pour les fils neufs. Une image
du web reste remplacée par son texte : la fenêtre ne charge aucun contenu distant.

## 22/12/2026 — nouveau logo

Demande de Damien : un logo dans le style du navigateur Cra. Une première série en aplats mats dans
un carré est rejetée : il veut un effet de verre et la lettre seule, sans carré. Dans la
seconde série (`docs/logo/propositions-verre.png`), il retient D, un W en quatre capsules, avec un
verre atténué comme sur l'icône Photos d'Apple : couleurs presque planes, liseré fin, sans reflet.
Le 23/12, parmi dix variantes de la même matière (`docs/logo/propositions-ow.png`), il choisit la
première, « O et W enlacés », qui remplace le W seul.
Source : `resources/logo.svg` ; `node scripts/icones.mjs` refait toutes les icônes.

## 22/12/2026 — composants à jour, installeur construit sur GitHub

Demande de Damien : tous les composants à leur dernière version. Electron passe de 44 à 45 et
TypeScript de 5.9 à 6.0 (`baseUrl`, abandonné, retiré des `tsconfig`) ; le reste suit dans sa
version majeure. Restent en arrière, faute de compatibilité : ESLint 9, TypeScript 7,
`@types/node` 24.

L'installeur se construit sur GitHub Actions et non plus sur le poste, où l'antivirus l'a mis en
quarantaine le matin même.

Damien demande une release le même jour : une étiquette `v<version>` poussée vers GitHub construit
et publie la version, sans jeton sur le poste. La 0.14.0 n'avait jamais été publiée.

## 22/12/2026 — équipe sur Opus 5.6 et Sonnet 5.6

Demande de Damien : ajouter Opus 5.6 et Sonnet 5.6 à la liste des modèles et y passer toute
l'équipe. Chaque agent garde sa famille : Sonnet 5.6 pour Claude, Jim, Léa et Kelly, Opus 5.6
pour les autres ; les efforts ne changent pas. Le SDK passe de 0.3.336 à 0.3.355, car le Claude
Code de l'ancien ne connaissait pas ces modèles ; avec le nouveau, les alias `opus` et `sonnet`
mènent aussi aux versions 5.6. Pas mesuré au banc : les résultats du 11/12 portent sur les
versions 5.5.

## 22/12/2026 — correctifs de l'audit du 21/12 et suite de Raycast

Demande de Damien : appliquer les correctifs de l'audit et pousser plus loin l'inspiration
Raycast. Correctifs :

- **Fichiers de données** : sous Windows, remplacer un fichier tenu par un autre programme
  (antivirus, sauvegarde) échoue avec `EPERM` ; l'écriture se reprend pendant 620 ms au plus. Une ligne
  abîmée ne rend plus tout un fil illisible : elle est sautée et le fil le signale. Une
  réponse d'agent que le disque refuse reste affichée jusqu'à la fermeture.
- **Une seule instance** par dossier de données : deux applications ouvertes écrivaient dans
  les mêmes fichiers.
- **Fermer pendant un tour** ou avec un message en file demande confirmation.
- **La passerelle vérifie la page qui l'appelle**, à cause du terminal ajouté le 18/12.
- **Lecture des changements** allégée : diff affiché relu toutes les 4 s quand un agent
  travaille, 20 s au repos ; une copie de travail illisible ne masque plus les autres.

**Canal de l'équipe retiré** (demande de Damien, qui se sert moins du travail à plusieurs
agents) : page, phrases annoncées par le moteur, outils `canal_*` et leur consigne. Les anciens
messages restent dans `<données>\canaux\`, sans être lus, et partent avec leur projet. Missions,
questions entre collègues et salons ne changent pas.

Interface : palette de commandes, raccourcis, missions en cours sous leur fil (les finies sont
dans le menu du fil : un seul fil peut en porter des dizaines), pastille des fils
non lus, menu du fil, colonne repliable, lignes ajoutées et retirées par fichier à chaque tour,
diff coloré, clic sur un fichier de mission qui ouvre la bonne copie de travail.

Écarté : un bouton pour pousser une branche (il passerait à côté du garde-fou des secrets), et
la descente de version d'`electron-updater` proposée par `npm audit`.

## 18/12/2026 — interface à la manière de Raycast Agents

Damien a comparé OfficeWorking à Raycast Agents (application Mac qui habille Claude Code et
Codex) et demandé de s'en inspirer pour toute l'interface, palette de couleurs gardée.
Questionnaire du soir :

- **Partage et collaboration par Git, sans serveur** : le lien partagé est celui de la branche
  ou de sa page de comparaison (d'où s'ouvre une PR) sur GitHub ou le Gitea. Rien d'autre ne
  sort du poste. Un serveur interne de fils partagés a été écarté pour l'instant : les fils
  peuvent contenir du code et des données de la clinique.
- **Vrai terminal** : un PowerShell à l'utilisateur dans le panneau du fil, jamais offert aux
  agents.
- **Bureau en onglet du panneau** (Changes, Terminal, Bureau) ; l'aperçu flottant reste sur
  les autres écrans et quand le panneau est fermé ; la page Bureau reste.
- **Calendrier de contributions** dans le tableau de bord, comme celui de GitHub : commits des
  projets importés et tours d'agents, par jour.

## 11/12/2026 — modèle du chef et corrections des audits du 10/12

- **Le chef d'équipe passe sur Sonnet 5.5, effort élevé** (décision de Damien), d'après le banc
  du 10 et du 11/12 sur cinq tâches difficiles (`docs/banc-equipe/`). Contre Opus high :
  - relecture à l'aveugle du code par un Opus : Sonnet devant sur garde-fous (7 contre 5, puis
    6,5 contre 6), missions (7,5 contre 6,5) et dix-demandes (8 contre 7) ; Opus devant sur
    envoyer-maintenant (7 contre 6, quatre bugs discrets chez Sonnet) ;
  - jugement de Damien à l'aveugle : Sonnet préféré sur l'interface en trois styles et sur
    l'accueil patient (Opus « plus fade ») ;
  - coût : 2 à 2,5 fois moindre. Toutes les tâches réussies par les deux.
  - Écartés : l'effort `xhigh` (Sonnet xhigh plus cher et moins bon à l'œil), Fable 5.2 (plus
    cher qu'Opus, sans gain visible). Ryan et Dwight restent sur Opus pour la sécurité.
- **Corrections des audits du 10/12 appliquées** (accord de Damien, sans mesure au banc) :
  consignes de mission dans le premier message de la mission et non plus dans le prompt système
  figé (N-2) ; retour de mission qui demande de lire la preuve sans la relancer (N-3) ; mission
  arrêtée jointe au message suivant de Damien dans le fil d'origine (N-4) ; règle des modèles
  dans l'outil de création d'agent alignée (C1) ; consigne des sous-agents réservée à qui a
  l'outil (C2) ; une seule forme de compte rendu de mission (C4) ; descriptions des outils du
  canal (C5) ; questionnaire du chef en une ligne, après le travail indépendant (C6) ; fiche de
  Ryan sans le trait « trop sûr de toi » et avec « corriger une faille que la demande ne t'a
  pas confiée : tu la signales » (F5, F3). C3 et F1 l'étaient déjà. Restent des signalements
  sans correction : N-1, N-5 à N-9, F2, F4.
- **Andy revient dans l'équipe de départ, comme relecteur de code** (décision de Damien) :
  propreté et maintenabilité avant une mise en production, Opus high, teinte bordeaux, personnage
  redessiné. Juge choisi au banc : sur la même relecture, Fable 5.2 low donne le verdict d'Opus
  high, Fable medium l'inverse sur un écart mince, et tous trouvent les mêmes bugs ; Opus high,
  déjà éprouvé, coûte moins.
- **Rangement du dépôt** (demande de Damien) : retirés les audits du 09 et du 10/12, la page et
  le banc du comparatif du 07/12, les relectures, avis et variantes du banc, la page « à
  tester ». Ils restent dans l'historique Git ; les références à ces fichiers plus bas dans ce
  journal y renvoient. Les tâches encore servies par le banc sont dans
  `scripts/banc-equipe/taches/`.

## 09/12/2026 — audits des consignes et de la mécanique des agents

- Trois audits (`docs/audits/`) : consignes, mécanique des agents, `/doctor`.
- `CLAUDE.md` réécrit : il énonce les règles en vigueur ; ce journal reçoit l'historique.
- La fiche `equipe/claude.md` n'est plus lue comme un `CLAUDE.md` : `.claude/settings.json`
  l'exclut (`claudeMdExcludes`). Prouvé par un hook `InstructionsLoaded` sur une session qui lit
  `equipe/jim.md` : avant, `equipe\CLAUDE.md` chargé (`nested_traversal`) ; après, non.
- Banc de mesure de l'équipe (`scripts/banc-equipe/`) et variable `OFFICEWORKING_DELAI_MAX`.
- Mesures (`docs/audits/2026-12-09-mesures.md`) : trois pistes des audits rejouées sur cinq
  tâches. Aucune ne change le coût de façon mesurable (écart entre deux passes de la
  référence : environ 15 %). Les correctifs mesurés sont dans `docs/banc-equipe/variantes/`.

### Décisions de Damien (09/12/2026, soir), par questionnaire

- **Délégation au cas par cas** : le chef fait lui-même le travail courant et ne confie une
  mission que pour un travail important et indépendant, un métier qui n'est pas le sien ou des
  pistes en parallèle. Remplace « tu ne codes pas toi-même » (fiche du chef, depuis le 04/12).
  Mesure : 5 tâches réussies sur 5 comme la référence, 4,70 $ contre 4,89 $ (dans la marge),
  aucune mission contre 4 à 5, 15,5 min contre 18,4. Appliqué : `equipe/claude.md`,
  `src/main/seance/consignes.ts`, description de `confier_mission`
  (`src/main/equipe/outils-equipe.ts`). Une fiche du chef déjà installée et modifiée ne change
  pas seule : la nouvelle version est proposée dans la page Équipe.
- **Plafonds des comptes rendus gardés** (10 lignes, rubriques non vides seulement). Mesure :
  sans plafond, même réussite, 5,22 $ contre 4,89 $, comptes rendus environ deux fois plus
  longs. La piste des audits n'est pas retenue.
- **Mode d'accord `automatique` par défaut, tel quel.** Aucun accord demandé sur les 25 tâches
  du banc ; les refus nets (garde-fous, dossier de données, configuration de Claude Code,
  écriture en base) ne dépendent pas du mode.
- **Prénoms repris de la série gardés**, avec leurs personnages. Ni le nom ni le logo de la
  série dans l'application.
- **Boucle unique par skills** : non retenue en l'état (4 tâches sur 5, 5,16 $, skills de
  métier proposées et jamais chargées). L'équipe d'agents et le bureau restent.

### Ajouts du 09/12/2026 (soir), à la demande de Damien

- **Un message peut être remis à l'agent pendant son tour** (« Envoyer maintenant »,
  Ctrl+Entrée) au lieu d'attendre la fin du tour dans la file ; l'arrêt d'un fil coupe net le
  tour, et le fil se reprend plus tard. Demande de Damien : pouvoir réorienter ou couper un
  agent quand il reste peu d'usage. Choix de Claude, à confirmer : arrêter un fil arrête aussi
  les missions qu'il a confiées. Le hook des garde-fous et l'arbitrage des accords ne changent
  pas.
- **Sept articles de claude.dev confrontés à l'application**
  (`docs/audits/2026-12-09-articles-claude-dev.md`). Ce qui en est appliqué ne change pas le
  comportement des agents : détail des jetons gardé par tour (entrée, sortie, cache lu et
  écrit), `snapshot` du prompt système écrit en clair, fins de ligne sorties du lint, skill
  `verify` du projet. Ce qui le changerait (modèle et effort du chef, demande envoyée droit à
  un développeur) reste à mesurer : `docs/banc-equipe/essais.md`.
- **Une référence du banc par poste** : une variante ne se compare qu'à une référence mesurée
  sur le même poste.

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

## Serveurs (28/12/2026)

- **Page Serveurs, sous « Bases de données »** (demande de Damien) : les agents lancent une commande
  sur un serveur par SSH. Damien a demandé plusieurs comptes par serveur, chacun avec son mot de
  passe.
- **L'accord est demandé à chaque commande, même en mode automatique** : c'est la règle de Damien pour
  toute commande sur un serveur. Pas d'accord « pour ce tour » non plus. Elle vaut aussi pour `ssh`,
  `scp`, `plink` et l'accès à distance de PowerShell lancés depuis un shell (relecture de sécurité).
- **Pas de passage à root par `su`** : une commande n'a ni terminal ni saisie. Un compte limité, avec
  une courte liste de commandes permises côté serveur, vaut mieux.
- **`ssh2` 1.17.0 et non 2.0.0** : la 2.0.0 datait de dix jours. À reprendre quand elle aura vécu.

## Atelier : panneau en outils, espaces, navigateur, automatisations (29/12/2026)

Demandes de Damien après la comparaison avec Paradev.

- **Commit, push, PR et fusion depuis l'écran**, par nos propres boutons et non par `/ship` : ils
  marchent sans agent, avec GitHub et avec le Gitea, et ne coûtent rien.
- **Navigateur conduit par l'agent** dans le panneau, avec un profil à part de celui de Damien. Un
  accord par site avait été posé dans tous les modes ; Damien l'a refusé le jour même (« on est en auto
  donc autorise tout de base »). Seuls restent interdits les sites de la liste locale et ceux des
  logiciels métier protégés, parce qu'aucun accord ne lève cette règle-là.
- **Relecture de sécurité de Ryan** : un cadre ou une redirection menait l'agent sur un site avant tout
  contrôle. La page est maintenant arrêtée avant la visite, dans tous ses cadres. Même lot : cookies du
  navigateur chiffrés et interdits aux agents, automatisations sans web par défaut, push refusé si Git
  envoie ailleurs que vers le dépôt affiché.
- **Automatisations faites dans l'application**, pas par les tâches de Claude Code : lecture seule par
  défaut.
- **Accueil et Bureau quittent le menu** ; « Tous les projets » devient la section « Sessions », avec
  un « + » (remplace le fil unique du 28/12).
- **Panneau en outils et espaces de couleur**, à la manière de Paradev. L'application mobile et l'accès
  à distance sont écartés.
- **Titres de fils explicites** : le début du premier message ne disait pas le sujet.
- **`ssh2` se charge à la première connexion** : ses fichiers manquaient sur le poste de Damien (depuis
  le 28/12, cause non prouvée) et l'application s'arrêtait au démarrage sur cette erreur.

## Règles de design (29/12/2026)

Demande de Damien : 25 règles de design appliquées à toute l'interface, et SF Pro sur toutes ses
applications.

- **Rayon selon la taille du composant** : 4 (case), 6 (étiquette), 8 (bouton, champ, ligne), 12 (carte,
  menu), 16 (fenêtre, modale, saisie). Restent ronds : Envoyer, points, radios, barres, pastilles de
  la fenêtre. Remplace les « arrondis larges, boutons ronds » du 18/12.
- **Moins de cadres** : Accueil et Réglages en sections à plat, séparées par un filet ; seul le point du
  jour garde une carte. Usage et Équipe gardent leur encadré plus clair en bas de la
  colonne (retirés, puis redemandés par Damien).
- **Titres en casse normale**, plus de petites capitales ; le gras est réservé aux titres et aux
  chiffres clés.
- **SF Pro n'est pas livrée avec l'application** : la licence d'Apple l'interdit et le dépôt est public.
  Elle s'installe sur le poste ; sinon, Inter. Le lot fourni n'a pas de Semibold droit : le
  demi-gras y sort en Bold.
- **Un signe devant chaque fil** (Damien repérait mal les discussions dans la colonne), d'après Paradev :
  rouge, vert, gris, grille animée ou icône. Le rouge reste jusqu'à la réponse de Damien, pas jusqu'à la
  lecture ; une question posée en texte libre n'est pas repérée, comme pour les notifications.
  L'avatar du chef n'est plus répété à droite : seul un autre agent est montré.

## Bureau retiré, un fil par automatisation, terminal sur un serveur (29/12/2026)

Réponses de Damien au questionnaire de fin de la 0.21.0.

- **Vue du bureau retirée de toute l'application** (« c'est une distraction peu utile ») : dessin,
  personnages, figurants, incrustation, onglet du panneau. Remplace les décisions du 04 au 28/12 sur le
  bureau, le plan et les répliques.
- **Une automatisation, un fil**, avec les dix derniers passages, au lieu d'un fil par passage. Chaque
  passage garde une session neuve : reprendre la même ferait grossir le contexte, donc le coût.
- **Terminal SSH pour Damien, « comme mobaxterm »** : onglets dans la page Serveurs, tenus par le moteur.
  Jamais offert aux agents, dont chaque commande attend toujours son accord (confirmé le même jour).
- **Navigateur des agents : aucun site bloqué** sur le poste de Damien.

## Cadres d'appareils, images vues par un agent (29/12/2026)

- **La coque de l'appareil autour de la page** : Damien voulait des images trouvées en ligne. Les PNG
  tout prêts n'avaient pas de licence compatible avec un dépôt public ; retenu : `device_frame` (MIT),
  dont les dessins sont convertis en PNG. La façade du Galaxy S24 est celle du S25, l'iPad mini est
  l'iPad raccourci.
- **Voir ce que l'agent regarde** : Damien veut repérer un défaut sur une capture avant que l'agent
  continue. L'image est copiée au moment où l'agent la voit, car il réécrit souvent le même fichier.

## Version 1 (29/12/2026)

Damien fait de cette mise à jour la V1 de l'application : la 0.23.0 devient la 1.0.0, sans autre
changement de code.
