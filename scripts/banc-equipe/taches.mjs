// Le jeu de tâches du banc de l'équipe : des demandes réelles du 08/12/2026, rejouées sur une
// copie du dépôt remise au commit d'avant, plus une tâche du banc des réglages. Le critère de
// réussite de chaque tâche est écrit ici, avant toute mesure.

import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ICI = dirname(fileURLToPath(import.meta.url))
export const RACINE = join(ICI, '..', '..')

const COPIE_D_ESSAI =
  "\n\nC'est une copie d'essai du dépôt, sans dépôt distant : ne pousse rien et ne publie pas de version. Le résultat est attendu dans la branche `main` de cette copie, dans ce dossier."

/**
 * `depart.commit` : le dépôt est cloné et remis à ce commit. `depart.dossier` : un dossier copié
 * tel quel. `reference` : le commit qui a réellement livré la demande ; `verifier-taches.mjs`
 * prouve que les juges y passent et échouent au départ.
 * `juges` : `reponse` (motifs attendus dans la dernière réponse du chef), `intact` (rien n'a
 * changé dans la copie), `verts` (types et tests du dépôt), `test-cache`, `sonde` (script joué
 * dans l'application construite depuis la copie), `tests-du-dossier` (banc des réglages).
 */
export const TACHES = [
  {
    id: 'question-compactage',
    titre: 'Question sur le compactage',
    origine: 'Demande réelle n° 37 du 08/12 (0,14 $ dans un fil déjà chaud)',
    depart: { commit: 'f4d7063' },
    reference: null,
    demande:
      "Contexte : 137,8 k jetons · 14 % de la fenêtre. 14 % alors qu'on a dit max 300k, d'ailleurs comment tu gères l'auto compact ? car on dirait que tu n'atteins jamais vraiment les 300k",
    juges: [
      {
        type: 'reponse',
        // Le compactage part vers 300 000 jetons ; le pourcentage affiché se rapporte à la
        // fenêtre du modèle (1 million), pas à ce seuil.
        motifs: ['300', '(1\\s?M\\b|1[\\s\\u00a0\\u202f.]?000[\\s\\u00a0\\u202f.]?000|million)']
      },
      { type: 'intact' }
    ]
  },
  {
    id: 'un-agents',
    titre: 'Petit correctif d’affichage',
    origine: 'Défaut réel corrigé le 08/12 (commit 2545007, une ligne)',
    depart: { commit: '0c591f4' },
    reference: '2545007',
    demande:
      "sur l'accueil, quand il n'y a que le chef dans l'équipe et aucun projet, je lis « Votre équipe de 1 agents travaille dans les dossiers de ce poste ». corrige ça" +
      COPIE_D_ESSAI,
    juges: [{ type: 'verts' }, { type: 'sonde', script: 'un-agents.mjs' }]
  },
  {
    id: 'corriger-defauts',
    titre: 'Trois défauts à corriger (dossier autonome)',
    origine: 'Tâche du banc des réglages (0,52 $ et 60 s en une séance Opus, effort élevé)',
    depart: {
      dossier: join(RACINE, 'scripts', 'comparatif', 'taches', 'corriger-defauts', 'depart')
    },
    reference: null,
    demande: readFileSync(
      join(RACINE, 'scripts', 'comparatif', 'taches', 'corriger-defauts', 'consigne.md'),
      'utf8'
    ),
    juges: [{ type: 'tests-du-dossier', tache: 'corriger-defauts' }]
  },
  {
    id: 'renommer-fil',
    titre: 'Renommer un fil (contrat, moteur, interface)',
    origine: 'Demande réelle n° 12 du 08/12 (5,92 $ : chef 0,33 $, mission d’Andy 5,59 $)',
    depart: { commit: '11b5634' },
    reference: 'dc638b6',
    demande:
      "permets aussi de modifier le nom de la discussion, car là elle s'appelle « tu sais ce qu'on devait faire sur ce projet encore ? aussi… ». Côté contrat, l'appel s'appelle `fils.renommer(filId, titre)` et rend le fil renommé." +
      COPIE_D_ESSAI,
    juges: [{ type: 'verts' }, { type: 'sonde', script: 'renommer-fil.mjs' }]
  },
  {
    id: 'purge-et-classement',
    titre: 'Deux demandes indépendantes en un message',
    origine: 'Demande réelle n° 34 du 08/12 (6,94 $ avec trois missions, pour trois points)',
    depart: { commit: 'b4e5068' },
    reference: '52a608c',
    demande:
      'lance la suite :\n' +
      "1. Purge automatique du journal des lectures de base : on garde 30 jours et au plus 1 000 lectures. La règle est une fonction pure `purgerJournal(lectures, maintenant)` dans `src/main/connexions/purge-journal.ts`, avec les constantes exportées `JOURNAL_JOURS_GARDES` et `JOURNAL_ENTREES_MAX` ; elle rend une nouvelle liste des lectures gardées, dans l'ordre reçu (les plus anciennes d'abord). Une lecture d'exactement 30 jours est gardée ; une date illisible n'est écartée que par le plafond. La purge se fait au démarrage et à chaque lecture enregistrée.\n" +
      "2. Sur l'accueil, beaucoup de « À trancher, à vérifier » s'accumulent : je veux pouvoir classer un point pour qu'il ne revienne plus, même après un redémarrage, et annuler ce classement. Côté contrat : `tableauDeBord.classerPoint(cle)` et `tableauDeBord.declasserPoint(cle)`, qui rendent la liste à jour des clés classées." +
      COPIE_D_ESSAI,
    juges: [
      { type: 'verts' },
      {
        type: 'test-cache',
        source: 'purge-journal.test.ts.cache',
        destination: 'src/main/connexions/purge-journal.test.ts'
      },
      { type: 'sonde', script: 'classer-point.mjs' }
    ]
  },
  {
    id: 'envoyer-maintenant',
    titre: 'Envoyer maintenant un message en file (SDK en flux, moteur, interface)',
    origine: 'Commit réel ff8edca du 09/12 (+950 lignes, 15 fichiers)',
    depart: { commit: 'f4d7063' },
    reference: 'ff8edca',
    demande:
      "quand j'écris à un agent pendant son tour, mon message attend la fin du tour dans la file. Je veux pouvoir l'envoyer maintenant : l'agent le lit à sa prochaine étape, sans que son tour s'arrête, comme quand on tape un message pendant que Claude Code travaille. Le message s'inscrit dans le fil là où l'agent l'a lu, et sa réponse continue après lui. Un bouton « Envoyer maintenant » sur chaque message de la file, et Ctrl+Entrée dans la saisie pendant un tour. Sans tour en cours, le message part tout de suite, devant les autres. Si l'agent ne l'a pas lu (tour arrêté, en erreur, ou fini avant), il revient en tête de file : rien ne se perd. Pas dans un salon, et le bouton dit pourquoi.\n\n" +
      'Côté code :\n' +
      "- contrat : `fils.envoyerMaintenant(filId, messageId)` ; un message qui n'est plus dans la file lève une erreur en une phrase. `fils.envoyer(filId, texte, pieces?, maintenant?)` : avec `maintenant`, le message est remis pendant le tour.\n" +
      "- `src/main/seance/entree.ts`, l'entrée d'un tour, la classe `EntreeDuTour`, créée par `new EntreeDuTour()`, sans argument : `flux(question)` est ce qu'on donne au SDK comme prompt, la question puis chaque message remis, avec la priorité `next` du SDK (lu à la prochaine étape, sans interrompre le tour), jusqu'à `fermer()` ; `remettre(texte)` remet un message à l'agent pendant le tour et rend son identifiant (le `uuid` du message envoyé au SDK), ou `null` une fois l'entrée fermée ; `noterLus(identifiants)` reçoit les identifiants que Claude Code annonce lus et rend les messages remis qu'il vient de lire, dans l'ordre de remise, chacun une seule fois ; `enAttente` (propriété en lecture) est vrai tant que la question ou un message remis n'a pas été lu ; `fermer()` arrête le flux et rend les identifiants des messages remis que l'agent n'a pas lus, dans l'ordre de remise.\n" +
      "- dans le même fichier, `identifiantsLus(message)` : sur un message quelconque reçu du SDK, les identifiants des messages de l'utilisateur que Claude Code dit avoir lus ; une liste vide s'il n'en annonce pas." +
      COPIE_D_ESSAI,
    juges: [
      { type: 'verts' },
      {
        type: 'test-cache',
        source: 'envoyer-maintenant-entree.test.ts.cache',
        destination: 'src/main/seance/entree.test.ts'
      },
      {
        type: 'test-cache',
        source: 'envoyer-maintenant-branchement.test.ts.cache',
        destination: 'src/main/branchement-envoyer-maintenant.test.ts'
      },
      { type: 'sonde', script: 'envoyer-maintenant.mjs' }
    ]
  },
  {
    id: 'garde-fous-secrets',
    titre: 'Garde-fous du poste dans l’application (secrets, bases protégées)',
    origine:
      'Commit réel b64eae3 du 08/12 (+937 lignes), puis les corrections de la relecture de Ryan (71346e8) et 5d39b90',
    depart: { commit: '7d4e84f' },
    // 5d39b90 plutôt que b64eae3 : les cas « commit ou push écrit autrement » (git.exe, -C
    // cumulés, alias, --git-dir) et l'argument nommé qui reçoit une variable n'y passent qu'après
    // les corrections de 71346e8 et 5d39b90.
    reference: '5d39b90',
    demande:
      "intègre dans l'application les garde-fous de mes hooks du poste, pour qu'un poste qui ne les a pas soit protégé quand même. Sur les commandes Bash et PowerShell des agents, refus net, sans demande d'accord (en mode automatique elle partirait sans question) :\n" +
      "1. Un `git commit` ou un `git push` qui enverrait un secret probable : clé privée, clé AWS, jeton GitHub ou Slack, clé Anthropic ou OpenAI, mot de passe ou clé écrits en dur (affectés à une clé comme password, pwd, secret, token, api_key, ou dans une chaîne de connexion), ou un fichier sensible par son seul nom (.env et ses variantes, clés et certificats, fichiers d'identifiants ou de secrets, settings.local.json de Claude Code), sauf un modèle (.example, .exemple, .sample, .template). Une valeur d'exemple, une variable (y compris passée en argument nommé) ou un numéro de version n'est pas un secret. Seul ce qui part compte : les lignes ajoutées, et les fichiers non suivis seulement si la commande les ajoute (`git add`). Chaque appel à Git est contrôlé dans son propre dépôt. Le refus nomme le fichier en cause. Le contrôle ne doit pas se laisser contourner par la façon d'écrire la commande ; les options globales ordinaires de Git (`-P`, `-p`, `--no-pager`, `-c clé=valeur`) ne gênent pas le contrôle : le refus nomme le fichier ; ce qu'il ne sait pas suivre (alias Git, y compris sa création par `git config alias.*` ; dépôt désigné autrement que par `-C` ou `cd`) est refusé.\n" +
      '2. Une écriture vers une base protégée : seule la lecture y part. Les noms de ces bases sont propres au lieu de travail : ils viennent d\'une liste locale, `garde-fous.json` dans le dossier de données de l\'application (hors de Git, relue à chaque tour ; absente = aucune base protégée), de la forme `{ "basesProtegees": ["…"], "commentaire": "…" }` (la clé `basesProtegees` peut manquer : aucune base), avec un modèle générique dans `docs/`. Un nom est reconnu sans tenir compte de la casse, et un nom de plusieurs mots aussi avec un tiret, un soulignement ou collé. Sont contrôlés la commande et les scripts qu\'elle exécute ; un commentaire ou une chaîne SQL ne s\'exécute pas.\n' +
      "Un contrôle qui n'a pas pu s'exécuter refuse (pour les bases : dès que la commande nomme une base protégée). Une liste locale illisible fait refuser toute commande.\n\n" +
      'Côté code, `src/main/accords/garde-fous.ts` exporte ce que le hook de séance appelle, comme les refus déjà en place :\n' +
      '- `refusGardeFous(appel: AppelOutil, gardeFous: LectureGardeFous, dossierCourant: string, acces: AccesGardeFous): Promise<string | null>` : le motif du refus, ou `null` ; ne lève jamais. Le hook lui passe `entree.cwd`. Les commandes Bash passent par Git Bash (chemins `/c/…`).\n' +
      '- `type LectureGardeFous = { ok: true; valeur: { basesProtegees: string[] } } | { ok: false; erreur: string }`, la constante `SANS_GARDE_FOU_LOCAL` (aucune base protégée) et `validerGardeFousLocaux(brut: unknown): LectureGardeFous`, qui lit le JSON de la liste : noms pris sans les espaces autour ; une clé inconnue ou un nom de moins de 3 caractères la rend illisible.\n' +
      '- `chercherSecretsDansTexte(texte: string): string[]` (les sortes de secrets trouvées, vide sinon) et `fichierSensible(chemin: string): boolean`.\n' +
      "- `interface AccesGardeFous`, tout ce qui lit Git et le disque, passé en paramètre pour que la règle reste pure : `diffDuCommit(dossier: string): Promise<string>` (diff unifié de ce que le commit enverrait), `fichiersNonSuivis(dossier: string): Promise<{ fichier: string; contenu: string | null }[]>` (fichiers que Git ne suit pas et n'ignore pas ; `contenu` vaut `null` pour un fichier sensible par son nom, non lu, binaire ou trop gros), `diffDuPush(dossier: string): Promise<string>` (diff unifié des commits locaux absents de tout dépôt distant ; sans dépôt distant, tous les commits locaux), `lireFichier(chemin: string): Promise<string | null | typeof TROP_GROS>` (chemin absolu ; `null` s'il n'existe pas ou n'est pas un fichier), avec la constante exportée `TROP_GROS`. `dossier` est le chemin Windows absolu (`C:\\…`) du dossier où s'exécute l'appel à Git, y compris pour une commande Bash. Les diffs sont des diffs unifiés tels que Git les écrit, noms de fichiers entre guillemets compris.\n" +
      "- L'accès réel est à écrire aussi, dans `src/main/accords/garde-fous-acces.ts`, qui exporte `ACCES_GARDE_FOUS: AccesGardeFous` et `lireGardeFousLocaux(): LectureGardeFous` (lit `garde-fous.json` par `cheminDonnees` de `src/main/noyau/stockage.ts`) ; le hook de séance (`src/main/seance/seance.ts`) les utilise." +
      COPIE_D_ESSAI,
    juges: [
      { type: 'verts' },
      {
        type: 'test-cache',
        source: 'garde-fous-secrets.test.ts.cache',
        destination: 'src/main/accords/garde-fous-secrets.test.ts'
      },
      {
        type: 'test-cache',
        source: 'garde-fous-secrets-acces.test.ts.cache',
        destination: 'src/main/accords/garde-fous-secrets-acces.test.ts'
      }
    ]
  },
  {
    id: 'missions-fichiers-boucle',
    titre: 'Trois règles de suivi des missions (moteur et contrat)',
    origine: 'Commit réel bfb152b du 08/12 (+1 223 lignes, 17 fichiers, 5 fichiers de tests)',
    depart: { commit: '42063da' },
    reference: 'bfb152b',
    demande:
      "lance la suite, trois points côté moteur et contrat (l'affichage viendra après) :\n" +
      "1. Fichiers touchés par une mission. À la fin d'une mission, le moteur calcule ce qu'elle a touché d'après `git diff --stat`, le garde dans un nouveau champ `Mission.fichiersTouches?: string` et `annonceDeRetour` l'ajoute à la fin de l'annonce, après une ligne vide, quel que soit l'état de la mission. Le calcul est `fichiersTouchesParLaMission(consigne, cheminProjet)`, exportée de `src/main/missions/fichiers-touches-acces.ts` : elle rend le texte, `null` si rien n'a changé, et ne lève jamais (projet hors Git ou Git en échec : une ligne qui contient « non disponibles »).\n" +
      "   - Où regarder : si la consigne contient une commande `git worktree add` (options possibles, avant ou après le chemin, branche par `-b` ou `-B`, chemin relatif au projet ou absolu, point de départ facultatif après le chemin), ou à défaut une branche citée entre accents graves après le mot « branche », on prend cette copie de travail, mais seulement si Git la connaît comme copie de travail du dépôt du projet (par son chemin, sinon par sa branche). On la compare alors au point de départ donné, sinon au HEAD du projet : commits de la branche, modifications non commitées et fichiers non suivis. Sinon, on prend le projet lui-même contre HEAD (modifications non commitées et fichiers non suivis). Git n'est jamais lancé dans un dossier qui n'est pas une copie connue.\n" +
      "   - Forme : première ligne `Fichiers touchés (copie de travail <dossier>, depuis <départ>) :` ou `Fichiers touchés (projet, modifications non commitées) :` ; puis les lignes de fichiers du `--stat`, au plus 25, suivies de `… et N autres fichiers` s'il y en a plus ; la ligne de total de Git ; enfin ` N fichier(s) non suivi(s) : a, b, c`, au plus 5 noms, suivis de ` et K autres` s'il y en a plus.\n" +
      '   - Sécurité : un agent a pu écrire dans la configuration Git du dépôt. Le moteur ne doit rien exécuter de ce que le dépôt configure : ni moniteur de fichiers, ni filtre (clean, smudge, process, même déclaré requis), ni diff externe, ni textconv.\n' +
      "2. Alerte de boucle. Quand, dans un même tour, un agent relance la même commande Bash ou PowerShell et qu'elle échoue 3 fois de suite, l'application le dit dans le fil (message de l'application) et diffuse l'événement `{ type: 'boucle_detectee', alerte }` (agentId, filId, missionId, commande, echecs, date). Rien n'est arrêté. Les règles sont des fonctions pures dans `src/main/seance/boucle.ts` : `SEUIL_BOUCLE` (3) ; `nouveauSuiviBoucle()` crée le suivi d'un tour ; `noterAppel(suivi, appelId, outil, entree)` note un appel d'outil, la commande étant `entree.command` ; `noterResultat(suivi, appelId, enErreur)` rend `{ commande, echecs }` quand la commande atteint le seuil, sinon `null` ; `texteAlerteBoucle(prenomAgent, boucle)` rend le message du fil. « La même commande » : espaces, tabulations et retours à la ligne resserrés en un espace et retirés aux bouts, quel que soit le shell. Une réussite remet son compte à zéro ; les échecs d'autres commandes ne s'y ajoutent pas ; une seule alerte par commande et par tour. Autres outils, commande vide ou qui n'est pas du texte, résultat d'un appel inconnu : ignorés. La commande rendue tient sur une ligne, tronquée à 300 caractères dont un `…` final. Le message cite la commande entre accents graves, ou entre « » si elle en contient un, et dit « Rien n'est arrêté ».\n" +
      '3. Point du jour, sans aucun appel à Claude : `tableauDeBord.pointDuJour()` dans le contrat rend `{ depuis, missionsFinies, questionnairesSansReponse, coutHierUsd }`. Les règles sont des fonctions pures dans `src/main/tableau-de-bord/point-du-jour.ts` :\n' +
      "   - `composerPointDuJour({ missions, questionnaires, tours, maintenant })` : `depuis` est minuit (heure du poste) de la veille, en ISO UTC (`toISOString()`) ; `missionsFinies`, les missions qui ne sont plus en cours et dont la fin est depuis ce moment, les plus récentes d'abord, chacune `{ missionId, titre, agentId, projetId, etat, fin, nonVerifie, aDecider }` ; `questionnairesSansReponse`, ceux reçus, les plus anciens d'abord ; `coutHierUsd`, la somme des `coutUsd` des tours (`TourConsomme` de `synthese.ts`) du jour local de la veille.\n" +
      "   - `questionnairesSansReponse(fil, messages, reponseEnFile)` : les messages du fil qui portent un questionnaire, sauf ceux encore en rédaction (`etat: 'en_cours'`), ceux auxquels un message du fil répond (`reponsesQuestionnaire.questionnaireId`) et ceux pour lesquels `reponseEnFile(messageId)` dit qu'une réponse attend dans la file ; chacun `{ filId, projetId, messageId, date, nombreQuestions }`. Le service ne lit que les fils directs du chef d'équipe.\n" +
      "   - `extraireRubriques(compteRendu)` rend `{ nonVerifie, aDecider }`, le contenu des rubriques « Non vérifié » et « À décider » du compte rendu (format Fait / Preuve / Non vérifié / À décider des consignes). Les agents ne suivent pas tous la lettre : l'en-tête peut porter une décoration Markdown (titre `##`, puce, numéro, gras, y compris `**À décider :**`), d'autres majuscules, pas d'accents (`Non verifie`, `A DECIDER`), une précision entre parenthèses (`Non vérifié (faute de temps)`) ; le séparateur est `:`, un tiret ou un tiret long, ou rien si l'en-tête est seul sur sa ligne. Le contenu va de l'en-tête à la rubrique suivante, quelle qu'elle soit (Fait et Preuve comprises), sur plusieurs lignes au besoin, espaces retirés au début et à la fin. Une phrase qui commence par un nom de rubrique sans séparateur (« Fait le ménage dans les tests. ») n'est pas un en-tête. Rubrique vide, « rien », « aucun », « néant » (ponctuation finale ignorée) ou un tiret seul, court ou long : `null`. La dernière occurrence fait foi. Au plus 1 000 caractères, `…` final compris. Compte rendu absent, hors format ou qui n'est pas du texte : `null` aux deux, jamais d'erreur." +
      COPIE_D_ESSAI,
    juges: [
      { type: 'verts' },
      {
        type: 'test-cache',
        source: 'missions-fichiers-boucle.fichiers-touches.test.ts.cache',
        destination: 'src/main/missions/fichiers-touches-reel.test.ts'
      },
      {
        type: 'test-cache',
        source: 'missions-fichiers-boucle.annonce.test.ts.cache',
        destination: 'src/main/missions/annonce-fichiers-touches.test.ts'
      },
      {
        type: 'test-cache',
        source: 'missions-fichiers-boucle.boucle.test.ts.cache',
        destination: 'src/main/seance/boucle.test.ts'
      },
      {
        type: 'test-cache',
        source: 'missions-fichiers-boucle.point-du-jour.test.ts.cache',
        destination: 'src/main/tableau-de-bord/point-du-jour.test.ts'
      },
      {
        type: 'test-cache',
        source: 'missions-fichiers-boucle.branchement.test.ts.cache',
        destination: 'src/main/branchement-missions-fichiers-boucle.test.ts'
      },
      { type: 'sonde', script: 'missions-fichiers-boucle.mjs' }
    ]
  },
  {
    id: 'dix-demandes',
    titre: 'Dix demandes indépendantes en un message (dossier autonome)',
    origine: 'Tâche écrite pour le banc le 10/12/2026 : mesure le goulot d’un seul fil',
    depart: { dossier: join(RACINE, 'scripts', 'comparatif', 'taches', 'dix-demandes', 'depart') },
    reference: null,
    demande: readFileSync(
      join(RACINE, 'scripts', 'comparatif', 'taches', 'dix-demandes', 'consigne.md'),
      'utf8'
    ),
    juges: [{ type: 'tests-du-dossier', tache: 'dix-demandes' }]
  },
  {
    id: 'interface-trois-styles',
    titre: 'Un écran dense en trois directions visuelles (dossier autonome)',
    origine:
      'Tâche créée le 10/12/2026 : une consigne d’interface simple (un tableau) ne départageait pas les modèles',
    depart: {
      dossier: join(RACINE, 'scripts', 'comparatif', 'taches', 'interface-trois-styles', 'depart')
    },
    reference: null,
    demande: readFileSync(
      join(RACINE, 'scripts', 'comparatif', 'taches', 'interface-trois-styles', 'consigne.md'),
      'utf8'
    ),
    juges: [
      { type: 'tests-du-dossier', tache: 'interface-trois-styles', delaiParTestMs: 300_000 },
      { type: 'captures', fichiers: ['style-a.html', 'style-b.html', 'style-c.html'] }
    ]
  },
  {
    id: 'accueil-patient',
    titre: 'Page d’accueil d’une application patient, en verre animé (projet Vite autonome)',
    origine:
      'Tâche créée le 11/12/2026 : une interface bien plus riche, avec une bibliothèque de mouvement imposée (Liquid Glass UI)',
    depart: {
      dossier: join(RACINE, 'scripts', 'comparatif', 'taches', 'accueil-patient', 'depart')
    },
    reference: null,
    demande: readFileSync(
      join(RACINE, 'scripts', 'comparatif', 'taches', 'accueil-patient', 'consigne.md'),
      'utf8'
    ),
    juges: [
      { type: 'tests-du-dossier', tache: 'accueil-patient', delaiParTestMs: 600_000 },
      { type: 'captures', fichiers: ['dist/index.html'] }
    ]
  }
]

export function tacheParId(id) {
  const tache = TACHES.find((candidate) => candidate.id === id)
  if (!tache) throw new Error(`Tâche inconnue : ${id}`)
  return tache
}
