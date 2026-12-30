// Contrat entre le moteur (processus principal) et l'interface (fenêtre).
// Le modifier d'abord, puis le code des deux côtés.

import type { ServiceApi } from './services-api'

// ---------- Équipe ----------

/** Modèles compris par Claude Code : une version précise, ou un alias de famille, qui suit la
 *  version que choisit le Claude Code embarqué. Jamais Haiku : il n'écrit pas de code fiable. */
export const MODELES_AGENT = [
  'claude-opus-5-6',
  'claude-sonnet-5-6',
  'opus',
  'sonnet',
  'fable'
] as const
export type ModeleAgent = (typeof MODELES_AGENT)[number]

/** Niveau de réflexion d'un agent, du plus léger au plus poussé, tel que Claude Code le
 *  nomme. Un modèle qui ne connaît pas le niveau demandé prend le plus proche en dessous. */
export const EFFORTS_AGENT = ['low', 'medium', 'high', 'xhigh', 'max'] as const
export type EffortAgent = (typeof EFFORTS_AGENT)[number]
/** Effort d'une fiche qui n'en dit rien (écrite avant ce réglage). */
export const EFFORT_PAR_DEFAUT: EffortAgent = 'high'

/** Teinte de l'avatar d'un agent. */
export const TEINTES_AGENT = [
  'vert',
  'bleu',
  'ambre',
  'corail',
  'violet',
  'turquoise',
  'rose',
  'ardoise',
  'brun',
  'indigo',
  'bordeaux'
] as const
export type TeinteAgent = (typeof TEINTES_AGENT)[number]

export interface Agent {
  /** Identifiant stable, aussi nom du fichier : minuscules, chiffres et tirets. */
  id: string
  /** Prénom affiché, utilisé pour l'interpeller : « @Léa ». */
  nom: string
  /** Métier, en quelques mots : « Développeuse React ». */
  role: string
  /** Quand faire appel à lui, en une phrase : sert au chef d'équipe pour distribuer. */
  description: string
  /** Son fonctionnement et sa manière de réagir, en Markdown. */
  consignes: string
  modele: ModeleAgent
  effort: EffortAgent
  teinte: TeinteAgent
  /** Le chef d'équipe : modère les salons, confie les missions, relaie les demandes d'accord. */
  estChef: boolean
  /** Ce que l'agent sait d'avance du lieu où il travaille : noms des textes joints à ses
   *  consignes (« clinique »), sans `.md`. */
  connaissances: string[]
  /** Les skills de Claude Code que l'agent peut charger (`CSTH-revue-code`, `plugin:skill`). Le
   *  chef d'équipe les a toutes, quelle que soit cette liste. */
  skills: string[]
  /** L'agent ne modifie rien : en séance de travail il n'a que les outils de lecture, la
   *  recherche web et ceux de l'application (ni `Edit`, `Write`, shell, ni sous-agents). */
  lectureSeule: boolean
  /** Ce que le moteur relève dans la fiche sans l'écarter (nom de skill mal formé, que Claude
   *  Code ignorerait sans rien dire), une phrase par point. Absent si rien n'est à signaler ;
   *  jamais écrit dans la fiche. */
  avertissements?: string[]
}

export type ActiviteAgent = 'libre' | 'travaille' | 'en_reunion' | 'attend_accord'

export interface EtatAgent {
  activite: ActiviteAgent
  /** Fil où il intervient en ce moment, s'il y en a un. */
  filId: string | null
  /** Ce qu'il fait, en quelques mots : « lit Chat.tsx ». */
  detail: string | null
  /** Les autres fils où il est pris en même temps ; absent s'il n'est qu'à un endroit. */
  ailleurs?: { filId: string; activite: Exclude<ActiviteAgent, 'libre'> }[]
}

// ---------- Projets ----------

export interface Projet {
  id: string
  nom: string
  /** Dossier du projet sur ce poste. */
  chemin: string
  ajouteLe: string
}

/** Le « projet » des sessions, ces fils qui parlent de tous les projets : il n'est pas dans la
 *  liste des projets et n'a ni dépôt ni terminal. */
export const PROJET_TRANSVERSE_ID = 'tous-les-projets'
/** L'agent de départ qui tient ces fils ; absent de l'équipe, le chef le remplace. */
export const AGENT_TRANSVERSE_ID = 'accueil'

export type ResultatClonage =
  | { reussi: true; projet: Projet }
  /** `detail` : ce que Git a répondu, ou les réglages du dépôt à lire. `aImporter` : le dossier du
   *  dépôt récupéré, que l'utilisateur importe après les avoir lus. */
  | { reussi: false; message: string; detail: string | null; aImporter?: string }

/** Dossier où Claude Code a déjà travaillé, proposé à l'import. */
export interface ProjetDetecte {
  nom: string
  chemin: string
  dernierUsage: string | null
  nombreSessions: number
}

/** Conversation Claude Code existante d'un projet, que l'on peut reprendre dans un fil. */
export interface SessionClaude {
  id: string
  resume: string
  modifieeLe: string
}

// ---------- Fils de discussion ----------

/** `direct` : l'utilisateur et un agent. `salon` : plusieurs agents, modérés par le chef. */
export type TypeFil = 'direct' | 'salon'

/** Longueur maximale du titre d'un fil donné par l'utilisateur. */
export const TITRE_FIL_MAX = 80

export interface Fil {
  id: string
  type: TypeFil
  projetId: string
  titre: string
  /** Un seul agent pour un fil direct ; pour un salon, les invités (le chef modère d'office). */
  participants: string[]
  /** Salon : nombre de prises de parole d'agents avant de rendre la main à l'utilisateur. */
  budgetTours: number
  creeLe: string
  modifieLe: string
  /** Fil direct : ce que le contexte de l'agent occupe après son dernier tour. Absent avant le
   *  premier tour, et pour un salon (chaque invité a sa propre session). */
  contexte?: ContexteFil
  /** L'automatisation dont ce fil reçoit les passages. */
  automatisationId?: string
  /** Aucun tour de ce fil ne modifie quoi que ce soit, quelle que soit la fiche de l'agent : ni
   *  ceux d'un passage, ni la réponse à un message de l'utilisateur. Fixé à chaque passage, d'après
   *  l'automatisation. */
  lectureSeule?: boolean
  /** Dans un fil en lecture seule : l'agent n'a pas le web non plus. */
  sansWeb?: boolean
  /** L'espace du projet où il est rangé ; absent, il est à la racine du projet. */
  espaceId?: string
  /** Un tour s'est fini sur une question, une décision à prendre ou un échec, et l'utilisateur n'a
   *  rien écrit depuis. */
  attendReponse?: boolean
}

export interface ContexteFil {
  /** Jetons du dernier appel au modèle : entrée, cache lu et créé, plus la sortie. */
  jetons: number
  /** Taille de la fenêtre du modèle, quand Claude Code l'a annoncée ; sinon `null`. */
  fenetre: number | null
}

export type Auteur =
  | { type: 'utilisateur' }
  | { type: 'agent'; agentId: string }
  /** Information de l'application : mission livrée, limite de tours atteinte… */
  | { type: 'application' }

export type EtatMessage = 'en_cours' | 'termine' | 'interrompu' | 'erreur'

export type EtatAction = 'en_cours' | 'faite' | 'refusee' | 'en_erreur'

/** Bornes de ce qu'une action garde d'une commande (entrée comme sortie) : au-delà, le début et
 *  la fin sont gardés, le milieu est remplacé par une ligne qui dit ce qui manque. */
export const COMMANDE_LIGNES_MAX = 200
export const COMMANDE_CARACTERES_MAX = 20_000

/** Une commande Bash ou PowerShell lancée par l'agent, telle qu'on la relit dans le fil. */
export interface CommandeAction {
  /** Ce que l'agent dit faire (« Revert incidental lockfile change ») ; `null` s'il ne l'a pas dit. */
  description: string | null
  /** La commande exacte, bornée. */
  entree: string
  /** Ce qu'elle a affiché, borné ; `null` tant qu'elle tourne. */
  sortie: string | null
  /** Vrai si l'entrée ou la sortie a été coupée. */
  tronquee: boolean
}

/** Lignes ajoutées et retirées par une modification de fichier. */
export interface LignesChangees {
  ajouts: number
  suppressions: number
}

/** Un appel d'outil, résumé en une ligne : « Lit src/main/index.ts ». */
export interface Action {
  id: string
  outil: string
  resume: string
  etat: EtatAction
  /** Commande Bash ou PowerShell : absente pour les autres outils, et dans un fil écrit avant. */
  commande?: CommandeAction
  /** Lignes changées par une modification de fichier, connues quand elle est faite. Absent des
   *  autres outils, d'un fil écrit avant, et quand Claude Code n'a pas donné le détail. */
  lignes?: LignesChangees
  /** Les images que l'outil a montrées à l'agent, telles qu'il les a vues : chemins de copies
   *  gardées quelques jours. */
  images?: string[]
}

/** Le temps d'un tour d'agent, connu à sa fin. Le temps d'attente est compris dans le total. */
export interface DureeTour {
  /** Du départ du tour à sa fin, en millisecondes. */
  totalMs: number
  /** Passé à attendre la réponse de l'utilisateur à une demande d'accord. */
  attenteAccordMs: number
  /** Passé en file avant le départ : message envoyé pendant un tour précédent, retour de
   *  mission arrivé pendant que l'agent répondait. Compté avant `totalMs`, pas dedans. */
  attenteFileMs: number
}

/** Fichier joint à un message de l'utilisateur : image, capture d'écran, document. Son
 *  contenu est copié dans le dossier de données de l'application ; l'agent le lit sur place. */
export interface PieceJointe {
  id: string
  /** Nom du fichier tel que l'utilisateur l'a donné, pour l'affichage seulement. */
  nom: string
  typeMime: string
  /** Taille en octets. */
  taille: number
}

/** Pièce que la fenêtre confie au moteur à l'envoi d'un message. */
export interface PieceAEnvoyer {
  nom: string
  typeMime: string
  contenu: Uint8Array
}

export const NOMBRE_MAX_PIECES = 10
export const TAILLE_MAX_PIECE_OCTETS = 20 * 1024 * 1024

/** Une option d'une question du questionnaire du chef d'équipe. */
export interface OptionQuestionnaire {
  libelle: string
  /** L'option que le chef recommande : elle est cochée d'avance dans le bloc. */
  recommandee: boolean
}

export interface QuestionQuestionnaire {
  intitule: string
  options: OptionQuestionnaire[]
  /** Faux : une seule option se choisit (boutons radio) ; vrai : plusieurs (cases à cocher). */
  choixMultiple: boolean
}

/** Décisions que le chef d'équipe soumet à l'utilisateur, à remplir d'un coup. Il vit dans le
 *  message du chef qui le pose, donc avec le journal du fil. */
export interface Questionnaire {
  questions: QuestionQuestionnaire[]
}

/** Réponse à une question : les rangs des options cochées (dans l'ordre des options) et le
 *  commentaire libre, vide si l'utilisateur n'en a pas écrit. */
export interface ReponseQuestion {
  choix: number[]
  commentaire: string
}

/** Les réponses de l'utilisateur, jointes au message qui les envoie : tant qu'aucun message du
 *  fil n'en porte pour un questionnaire, le questionnaire reste à remplir. */
export interface ReponsesQuestionnaire {
  /** Identifiant du message du chef qui porte le questionnaire. */
  questionnaireId: string
  reponses: ReponseQuestion[]
}

export const QUESTIONNAIRE_QUESTIONS_MAX = 10
export const QUESTIONNAIRE_INTITULE_MAX = 300
export const QUESTIONNAIRE_OPTIONS_MIN = 2
export const QUESTIONNAIRE_OPTIONS_MAX = 8
export const QUESTIONNAIRE_LIBELLE_MAX = 200
export const QUESTIONNAIRE_COMMENTAIRE_MAX = 2000

// ---------- Propositions d'un agent ----------

/** Ce qu'un agent prépare et que l'utilisateur enregistre lui-même. Jamais de mot de passe, ni de
 *  droit : il les donne dans le formulaire. */
export type ContenuProposition =
  | { type: 'projet'; chemin: string }
  /** Remplace toutes les commandes du bouton « Run » du projet. */
  | { type: 'lancement'; projetId: string; commandes: CommandeLancement[] }
  | {
      type: 'connexion'
      champs: Pick<ConnexionBase, 'nom' | 'serveur' | 'base' | 'utilisateur'>
    }
  | {
      type: 'serveur'
      champs: Pick<Serveur, 'nom' | 'hote' | 'port'> & { utilisateurs: string[] }
    }
  | {
      type: 'automatisation'
      champs: Pick<Automatisation, 'nom' | 'projetId' | 'agentId' | 'consigne' | 'horaire'>
    }

export type EtatProposition = 'a_valider' | 'enregistree' | 'ecartee'

export type Proposition = ContenuProposition & { id: string; etat: EtatProposition }

/** Par message : au-delà, l'utilisateur ne les lirait plus. */
export const PROPOSITIONS_MAX = 10

export interface Message {
  id: string
  filId: string
  auteur: Auteur
  /** Peut être vide quand le message ne porte que des pièces jointes. */
  texte: string
  pieces: PieceJointe[]
  actions: Action[]
  etat: EtatMessage
  date: string
  /** Coût du tour en dollars, connu à la fin. */
  coutUsd: number | null
  /** Message d'agent : le temps du tour, connu à la fin. Absent d'un message écrit avant. */
  duree?: DureeTour
  /** Message du chef d'équipe : les décisions qu'il demande, sous forme de questionnaire. */
  questionnaire?: Questionnaire
  /** Message de l'utilisateur : ses réponses à un questionnaire du fil. */
  reponsesQuestionnaire?: ReponsesQuestionnaire
  /** Message d'agent : ce qu'il a préparé et que l'utilisateur enregistre ou écarte. */
  propositions?: Proposition[]
  /** Message de l'application : un passage d'automatisation commence ici. */
  debutDePassage?: boolean
}

/** Message de l'utilisateur envoyé pendant qu'un tour est en cours : il part à la fin du tour,
 *  ou tout de suite par « Envoyer maintenant » (`fils.envoyerMaintenant`). */
export interface MessageEnAttente {
  id: string
  texte: string
  /** Noms des pièces jointes ; leur contenu reste dans le moteur. */
  nomsPieces: string[]
  /** Pourquoi le message ne peut pas être remis à l'agent pendant le tour en cours, en une
   *  phrase ; `null` : il peut l'être. Sans tour en cours, « Envoyer maintenant » le fait
   *  partir aussitôt, quelle que soit cette valeur. */
  pasPendantLeTour: string | null
}

/** Messages en attente d'un fil, dans l'ordre d'envoi. `enPause` : le tour précédent s'est
 *  arrêté (interrompu ou en erreur), rien ne part tant que l'utilisateur ne le décide pas. */
export interface FileDAttente {
  messages: MessageEnAttente[]
  enPause: boolean
}

// ---------- Recherche dans les fils ----------

/** Bornes de la recherche : longueur du texte cherché, nombre de résultats, durée. Au-delà de
 *  l'une ou l'autre des deux dernières, la recherche s'arrête et se dit incomplète. */
export const RECHERCHE_TEXTE_MIN = 2
export const RECHERCHE_TEXTE_MAX = 200
export const RECHERCHE_RESULTATS_MAX = 50
export const RECHERCHE_DUREE_MAX_MS = 1500

/** Passage surligné d'un extrait : position de début et de fin (exclue) dans `extrait`. */
export interface Surlignage {
  debut: number
  fin: number
}

/** Un endroit où le texte cherché apparaît : le titre d'un fil, ou l'un de ses messages. */
export interface ResultatRecherche {
  filId: string
  /** Le message trouvé ; `null` quand c'est le titre du fil. */
  messageId: string | null
  /** Auteur du message ; `null` pour un titre. */
  auteur: Auteur | null
  /** Date du message, ou de la dernière modification du fil pour un titre. */
  date: string
  /** Le passage autour du texte trouvé, sur une ligne, avec « … » s'il est coupé. */
  extrait: string
  surlignages: Surlignage[]
}

export interface RechercheFils {
  /** Fils les plus récents d'abord ; dans un fil, le titre puis les messages les plus récents. */
  resultats: ResultatRecherche[]
  /** Vrai si la recherche s'est arrêtée à l'une de ses bornes avant d'avoir tout lu. */
  incomplete: boolean
}

// ---------- Missions ----------

export type EtatMission = 'en_cours' | 'livree' | 'echouee' | 'interrompue'

/** Travail confié par le chef d'équipe à un agent, suivi dans le panneau des missions. */
export interface Mission {
  id: string
  titre: string
  consigne: string
  agentId: string
  projetId: string
  /** Fil d'où la mission est partie : le compte rendu y revient. */
  filOrigineId: string
  /** Fil où l'agent mène la mission : on y suit son travail et on peut lui répondre. */
  filId: string
  /** Faux : toute écriture dans un fichier d'interface demandera l'accord de l'utilisateur. */
  toucheInterface: boolean
  etat: EtatMission
  debut: string
  fin: string | null
  compteRendu: string | null
  coutUsd: number
  /** Résumé `git diff --stat` joint à la fin : copie de travail de la mission si sa consigne en
   *  nomme une, sinon le projet. Borné en lignes. Absent avant la fin, et pour une mission finie
   *  avant ce champ. */
  fichiersTouches?: string
  /** Temps passé par le tour de la mission à attendre un accord, connu à la fin. Absent d'une
   *  mission terminée avant cette mesure. */
  attenteAccordMs?: number
}

/** Un agent relance la même commande en échec, plusieurs fois dans un même tour. L'application
 *  prévient seulement : rien n'est arrêté. */
export interface AlerteBoucle {
  agentId: string
  filId: string | null
  missionId: string | null
  /** La commande, sur une ligne, tronquée. */
  commande: string
  /** Nombre d'échecs à la suite au moment de l'alerte. */
  echecs: number
  date: string
}

// ---------- Point du jour ----------

/** Une mission finie, avec ce que son compte rendu laisse en suspens. */
export interface MissionDuPoint {
  missionId: string
  titre: string
  agentId: string
  projetId: string
  etat: Exclude<EtatMission, 'en_cours'>
  fin: string
  /** Rubrique « Non vérifié » du compte rendu ; `null` si elle est absente, vide ou si le compte
   *  rendu ne suit pas le format. */
  nonVerifie: string | null
  /** Rubrique « À décider », mêmes règles. */
  aDecider: string | null
}

/** Questionnaire du chef d'équipe auquel personne n'a répondu (ni dans le fil, ni en file). */
export interface QuestionnaireEnAttente {
  filId: string
  projetId: string
  /** Le message du chef qui porte le questionnaire. */
  messageId: string
  date: string
  nombreQuestions: number
}

/** Ce qui s'est passé depuis la veille, rassemblé sans aucun appel à Claude. */
export interface PointDuJour {
  /** Début de la veille (minuit local), au format ISO. */
  depuis: string
  /** Missions finies depuis `depuis`, les plus récentes d'abord. */
  missionsFinies: MissionDuPoint[]
  /** Les plus anciens d'abord. */
  questionnairesSansReponse: QuestionnaireEnAttente[]
  /** Dépense de la veille (jour local), estimée au tarif de l'API. */
  coutHierUsd: number
  /** Clés des points « À décider » / « Non vérifié » que l'utilisateur a classés. La clé d'un
   *  point est calculée par l'interface ; le moteur la garde sans l'interpréter. */
  pointsClasses: string[]
}

// ---------- Accords ----------

/** Pourquoi une action attend l'accord de l'utilisateur. Les trois premiers motifs sont les
 *  familles qui ne partent jamais sans lui ; `serveur` couvre une commande sur un serveur, qui
 *  l'attend quel que soit le mode ; `equipe` couvre la création et la modification d'un
 *  agent par le chef d'équipe, dont les consignes vaudront pour toutes ses séances à venir ;
 *  `regle_du_poste` couvre ce qu'un garde-fou du poste soumet à accord, et toute écriture ou
 *  commande quand le mode d'accord est `demander`. */
export type MotifAccord =
  | 'suppression'
  | 'base_de_donnees'
  | 'interface_hors_mission'
  | 'serveur'
  /** Un agent veut écrire dans un service, avec une clé de l'utilisateur. */
  | 'api'
  /** Un agent veut lire un site et y agir, dans le navigateur du panneau. */
  | 'site'
  | 'equipe'
  | 'regle_du_poste'

export interface DemandeAccord {
  id: string
  /** L'agent qui veut agir ; la demande est présentée par le chef d'équipe. */
  agentId: string
  projetId: string
  filId: string | null
  missionId: string | null
  motif: MotifAccord
  /** Ce que l'agent veut faire, en une phrase lisible. */
  resume: string
  /** La commande ou le chemin exact. */
  detail: string
  date: string
}

/** `autoriser_pour_le_tour` : ne redemande plus pour ce motif jusqu'à la fin du tour. */
export type ReponseAccord = 'autoriser' | 'autoriser_pour_le_tour' | 'refuser'

// ---------- Connexions aux bases (lecture seule) ----------

/** Ce que l'interface connaît d'une connexion : jamais le mot de passe. */
export interface ConnexionBase {
  id: string
  /** Nom donné par l'utilisateur ; c'est le seul que les agents voient. */
  nom: string
  serveur: string
  base: string | null
  utilisateur: string
  /** Chiffrer l'échange avec le serveur (à décocher pour un serveur ancien qui le refuse). */
  chiffrerEchange: boolean
  /** Accepter un certificat que le poste ne sait pas vérifier (auto-signé, cas courant d'un
   *  serveur interne). Décoché, la connexion échoue si l'identité du serveur n'est pas prouvée. */
  accepterCertificatInconnu: boolean
}

export interface SaisieConnexion extends Omit<ConnexionBase, 'id'> {
  /** Identifiant d'une connexion existante à modifier ; absent pour une création. */
  id?: string
  /** Vide lors d'une modification : le mot de passe enregistré est conservé. */
  motDePasse: string
}

export interface ResultatTest {
  reussi: boolean
  /** En cas d'échec : ce qui ne va pas, en une phrase. */
  message: string
}

/** Une image lue sur le disque, ou la raison pour laquelle elle ne s'affiche pas. */
export type ResultatImage = { reussi: true; adresse: string } | { reussi: false; message: string }

export interface LectureBase {
  date: string
  agentId: string
  connexion: string
  requete: string
  nombreLignes: number
}

// ---------- Serveurs (commandes par SSH) ----------

/** Un compte du serveur : ce que l'interface en connaît, jamais le mot de passe. */
export interface CompteServeur {
  id: string
  /** Les agents le voient : c'est par lui qu'ils désignent le compte. */
  utilisateur: string
}

export interface Serveur {
  id: string
  /** Nom donné par l'utilisateur ; les agents le voient, jamais l'adresse. */
  nom: string
  hote: string
  port: number
  /** Empreinte de la clé du serveur, reconnue par l'utilisateur et exigée à chaque session.
   *  `null` : pas encore reconnue, aucune commande ne part. */
  empreinte: string | null
  /** Au moins un, dans l'ordre de saisie. */
  comptes: CompteServeur[]
}

export interface SaisieCompteServeur {
  /** Identifiant d'un compte existant ; absent pour un nouveau. */
  id?: string
  utilisateur: string
  /** Vide pour un compte existant : le mot de passe enregistré est conservé, si l'adresse du
   *  serveur et le nom du compte n'ont pas changé. */
  motDePasse: string
}

export interface SaisieServeur {
  /** Identifiant d'un serveur existant à modifier ; absent pour une création. */
  id?: string
  nom: string
  hote: string
  port: number
  comptes: SaisieCompteServeur[]
}

export interface ResultatTestServeur extends ResultatTest {
  /** L'empreinte présentée par le serveur quand elle n'est pas celle qui est reconnue. */
  empreinteAReconnaitre: string | null
}

/** Un terminal que l'utilisateur a ouvert sur un serveur. Il s'écrit et se lit par le domaine
 *  `terminal`, avec son identifiant. */
export interface TerminalDistant {
  id: string
  serveurId: string
  compteId: string
  /** Noms au moment de l'ouverture : le serveur peut avoir été modifié ou retiré depuis. */
  serveur: string
  compte: string
  /** La session a pris fin ; ce qu'elle a affiché se lit jusqu'à la fermeture de l'onglet. */
  termine: boolean
}

/** Un échec attendu (serveur injoignable, clé à reconnaître, mot de passe refusé) se rend, il ne
 *  se lève pas. */
export type OuvertureTerminalDistant =
  | { terminal: TerminalDistant }
  | { terminal: null; message: string; empreinteAReconnaitre: string | null }

export interface CommandeServeur {
  date: string
  agentId: string
  serveur: string
  compte: string
  commande: string
  /** `interrompue` : délai dépassé ou tour arrêté ; `echec` : la session n'a pas tenu ;
   *  `sans_reponse` : l'attente de l'accord a pris fin sans l'utilisateur, rien n'a été lancé. */
  issue: 'terminee' | 'interrompue' | 'echec' | 'refusee' | 'sans_reponse'
  /** `null` si la commande n'a pas fini d'elle-même. */
  codeRetour: number | null
}

// ---------- Tableau de bord ----------

export interface ConsommationAgent {
  agentId: string
  coutUsd: number
  jetons: number
}

export interface ConsommationModele {
  modele: string
  coutUsd: number
  jetons: number
}

export interface ConsommationJour {
  /** Jour au format AAAA-MM-JJ. */
  jour: string
  coutUsd: number
}

export interface SyntheseConsommation {
  aujourdhui: { coutUsd: number; jetons: number }
  parAgent: ConsommationAgent[]
  parModele: ConsommationModele[]
  septDerniersJours: ConsommationJour[]
}

/** Intensité d'un jour du calendrier : 0 sans contribution, puis 1 à 4 selon le quartile du
 *  jour parmi les jours actifs de la période (pas de seuils fixes). */
export type NiveauContribution = 0 | 1 | 2 | 3 | 4

export interface ContributionsJour {
  /** Jour local du poste, au format AAAA-MM-JJ. */
  jour: string
  /** Commits du jour dans les dépôts Git des projets importés, sans doublon. */
  commits: number
  /** Tours d'agents finis ou en cours ce jour-là. */
  tours: number
  /** Dépense des tours du jour au tarif de l'API ; 0 sans tour. */
  coutUsd: number
  niveau: NiveauContribution
}

/** Le calendrier de contributions du tableau de bord, à la manière de GitHub. */
export interface CalendrierContributions {
  /** Chaque jour, du lundi de la première des 53 semaines jusqu'à aujourd'hui inclus. */
  jours: ContributionsJour[]
  /** Commits et tours de toute la période. */
  totalCommits: number
  totalTours: number
  /** Projets dont l'historique n'a pas pu être lu (hors Git, Git en échec), par nom. */
  projetsIgnores: string[]
}

/** Un nombre de tours ou de missions et leur durée moyenne (0 quand il n'y en a pas). */
export interface DureesMoyennes {
  nombre: number
  moyenneMs: number
}

export interface EfficaciteAgent {
  agentId: string
  tours: DureesMoyennes
  missions: DureesMoyennes
  attenteAccordMs: number
  attenteFileMs: number
}

export interface MissionLongue {
  missionId: string
  titre: string
  agentId: string
  etat: EtatMission
  dureeMs: number
  /** Part de la durée passée à attendre un accord ; 0 si elle n'a pas été mesurée. */
  attenteAccordMs: number
  fin: string
}

/** Les durées des sept derniers jours, pour juger de l'efficacité de l'équipe. Les missions
 *  interrompues n'y comptent pas : leur durée dit quand on les a arrêtées, pas leur travail. */
export interface SyntheseEfficacite {
  tours: DureesMoyennes
  missions: DureesMoyennes
  attenteAccordMs: number
  attenteFileMs: number
  /** Du plus long temps cumulé (tours, attentes comprises) au plus court. */
  parAgent: EfficaciteAgent[]
  /** Les cinq plus longues, de la plus longue à la plus courte. */
  missionsLongues: MissionLongue[]
}

/** La fenêtre de cinq heures de l'abonnement, celle qui se remplit pendant qu'on travaille. */
export const CLE_QUOTA_CINQ_HEURES = 'five_hour'

/** Part utilisée d'une limite de l'abonnement, quand Claude Code la communique. */
export interface Quota {
  /** La fenêtre de la limite, telle que Claude Code la nomme : `five_hour`, `seven_day`… */
  cle: string
  libelle: string
  pourcentage: number
  remiseAZero: string | null
}

export interface EtatMachine {
  nom: string
  processeurPourcent: number
  memoirePourcent: number
  memoireTotaleGo: number
  disqueLibreGo: number
}

// ---------- Vérification du poste ----------

/** `bloquant` : l'application ne peut pas faire travailler les agents tant que ce n'est pas réglé. */
export type NiveauPoste = 'ok' | 'attention' | 'bloquant'

export interface PointPoste {
  sujet: 'installation' | 'connexion' | 'consignes' | 'hooks'
  niveau: NiveauPoste
  titre: string
  /** Une ou deux phrases pour un non-technicien : ce qui est constaté, et quoi faire. */
  message: string
}

/** Ce que l'application constate du poste, sans rien modifier ni consommer l'abonnement. La
 *  connexion n'est vue que par sa présence : sa validité ne se prouve que par un vrai tour. */
export interface VerificationPoste {
  /** Faux si un point est bloquant. */
  pret: boolean
  /** Version de la commande `claude` du poste ; `null` si elle est introuvable. */
  versionClaudeCode: string | null
  /** Version de Claude Code embarquée dans l'application, celle qui fait travailler les agents. */
  versionMoteur: string | null
  points: PointPoste[]
}

// ---------- Mises à jour des fiches de l'équipe de départ ----------

export interface LigneDifference {
  type: 'egale' | 'ajoutee' | 'retiree'
  texte: string
}

/** Une fiche de l'équipe de départ que l'utilisateur peut accepter ou refuser. Une fiche jamais
 *  modifiée suit l'équipe de départ seule, au démarrage : elle n'apparaît pas ici. */
export interface MiseAJourFiche {
  /** `nouvel_agent` : absent de l'installation ; `nouvelle_version` : la fiche installée a été
   *  modifiée (ou son origine est inconnue) et l'équipe de départ en a une autre version. */
  nature: 'nouvel_agent' | 'nouvelle_version'
  agentId: string
  nom: string
  role: string
  /** Fiche installée, `null` pour un nouvel agent. */
  actuelle: string | null
  proposee: string
  /** De la fiche actuelle (vide pour un nouvel agent) vers la fiche proposée, ligne à ligne. */
  difference: LigneDifference[]
}

// ---------- Premier lancement : composition de l'équipe ----------

/** Un agent de l'équipe de départ, tel que l'utilisateur le choisit au premier lancement. */
export interface AgentDeDepart {
  id: string
  nom: string
  role: string
  /** Quand faire appel à lui, en une phrase. */
  description: string
  teinte: TeinteAgent
  /** Le chef d'équipe : toujours dans l'équipe, sa case ne se décoche pas. */
  estChef: boolean
}

/** Bornes d'une discussion de composition, partagées avec la fenêtre. */
export const COMPOSITION_ECHANGES_MAX = 12
export const COMPOSITION_TEXTE_MAX = 2000

/** Une prise de parole de la discussion de composition, que la fenêtre garde et renvoie en
 *  entier à chaque appel : le moteur n'en retient rien. */
export interface EchangeComposition {
  auteur: 'utilisateur' | 'chef'
  texte: string
}

export interface PropositionComposition {
  /** Ce que le chef répond : une question sur le métier, ou l'explication de sa proposition. */
  texte: string
  /** Identifiants proposés, chef compris, dans l'ordre de l'équipe de départ ; `null` si le chef
   *  pose encore une question. Rien n'est enregistré : l'utilisateur valide par `composer`. */
  agentIds: string[] | null
  coutUsd: number
}

// ---------- Réglages ----------

/** `automatique` : rien n'est demandé à l'utilisateur.
 *  `tout_sauf_sensible` : tout part sans question, sauf les motifs d'accord.
 *  `demander` : chaque écriture et chaque commande demande l'accord, comme Claude Code. */
export type ModeAccord = 'automatique' | 'tout_sauf_sensible' | 'demander'

/** `systeme` : l'application suit le réglage clair ou sombre de Windows. */
export const THEMES = ['systeme', 'clair', 'sombre'] as const
export type Theme = (typeof THEMES)[number]

export interface Reglages {
  theme: Theme
  /** Le nom que les agents donnent à l'utilisateur dans un salon. */
  nomUtilisateur: string
  modeAccord: ModeAccord
  /** Nombre de prises de parole proposé à la création d'un salon. */
  budgetToursParDefaut: number
  /** Nombre de lignes au plus rendues par une lecture de base. */
  plafondLignesLecture: number
  /** Faux : aucune alerte quand la limite des 5 heures de l'abonnement se remplit. */
  alerteConsommationActive: boolean
  /** Part de la limite des 5 heures (en %, entier) à partir de laquelle l'alerte se déclenche. */
  alerteConsommationSeuil: number
  /** Vrai : une notification Windows prévient d'une fin de tour ou de mission, d'un accord
   *  attendu, d'un seuil de consommation franchi. Jamais quand la fenêtre a le focus. */
  notificationsActives: boolean
}

// ---------- Changements : le panneau de droite d'un fil ----------

/** Ce qui est arrivé à un fichier, d'après Git. */
export type StatutFichier = 'ajoute' | 'modifie' | 'supprime' | 'renomme'

/** Une ligne d'un diff. Les numéros sont ceux de l'ancienne et de la nouvelle version ; une ligne
 *  ajoutée n'a pas d'ancien numéro, une ligne supprimée pas de nouveau. */
export interface LigneDiff {
  type: 'ajout' | 'suppression' | 'contexte'
  ancien: number | null
  nouveau: number | null
  texte: string
}

/** Un morceau de diff (`@@ … @@`), avec les lignes inchangées sautées juste avant lui. */
export interface MorceauDiff {
  entete: string
  sautees: number
  lignes: LigneDiff[]
}

export interface FichierModifie {
  /** Chemin relatif à la copie de travail, en barres obliques. */
  chemin: string
  /** Ancien chemin d'un fichier renommé ; `null` sinon. */
  ancienChemin: string | null
  statut: StatutFichier
  /** Nouveau fichier que Git ne suit pas encore. */
  nonSuivi: boolean
  binaire: boolean
  ajouts: number
  suppressions: number
  morceaux: MorceauDiff[]
  /** Le diff du fichier a été coupé : trop long pour être affiché en entier. */
  tronque: boolean
}

/** Adresses web d'une branche sur le dépôt distant du projet, pour la partager. Calculées sans
 *  réseau, d'après l'adresse du dépôt distant ; ce qui pourrait y servir d'identifiant est retiré. */
export interface LiensDeBranche {
  hebergeur: 'github' | 'gitea'
  /** La branche sur le site du dépôt. */
  branche: string
  /** La page qui compare la branche à la branche principale, d'où s'ouvre une PR. */
  comparaison: string
  /** La branche est connue du dépôt distant (référence locale `origin/…`, sans réseau). Non
   *  poussée, les liens ne mènent encore à rien. */
  poussee: boolean
  /** Commits de la copie que le dépôt distant n'a pas encore, d'après la même référence locale :
   *  le lien montre la branche sans eux. 0 pour une branche jamais poussée (`poussee` le dit). */
  commitsAPousser: number
}

/** Une copie de travail Git du projet : son dossier, ou une copie `git worktree` d'une mission. */
export interface CopieDuProjet {
  dossier: string
  /** `null` : copie détachée. */
  branche: string | null
  /** Le dossier du projet lui-même : ses changements sont ceux qui ne sont pas commités. Les
   *  autres copies se comparent à la branche principale (commits de la branche compris). */
  principale: boolean
  /** Ce à quoi la copie est comparée, pour l'affichage (« non commité », « main »). */
  comparaison: string
  ajouts: number
  suppressions: number
  nombreFichiers: number
  liens: LiensDeBranche | null
  /** Git n'a pas pu lire cette copie : ses totaux sont à zéro faute de mieux. Les autres copies
   *  s'affichent quand même. */
  illisible: boolean
}

// ---------- Dépôt : commiter, pousser, ouvrir et fusionner une PR ----------

/** Un fichier non commité d'une copie de travail : ce que l'utilisateur peut choisir de commiter. */
export interface FichierACommiter {
  /** Chemin relatif à la copie de travail, en barres obliques. */
  chemin: string
  ancienChemin: string | null
  statut: StatutFichier
  nonSuivi: boolean
}

/** Le site qui porte le dépôt distant « origin », d'où s'ouvrent les PR. */
export interface HebergementDepot {
  hebergeur: LiensDeBranche['hebergeur']
  /** Adresse du site, telle qu'un jeton s'y rattache : `https://hote:port`. */
  site: string
  /** « propriétaire/dépôt ». */
  depot: string
  /** Un jeton est enregistré pour ce site. */
  jeton: boolean
}

/** Où en est une copie de travail, d'après Git seul : aucun appel réseau. */
export interface EtatDepot {
  /** Pourquoi rien ne peut se faire ici, en une phrase ; `null` sinon. */
  empechement: string | null
  /** `null` : copie détachée. */
  branche: string | null
  /** La branche principale, vers laquelle s'ouvre une PR. */
  principale: string
  /** La copie est sur la branche principale : on n'y commite pas, on crée d'abord une branche. */
  surPrincipale: boolean
  /** Identifiant du dernier commit, et sa première ligne. */
  commit: string
  titreDuCommit: string
  fichiers: FichierACommiter[]
  /** Le dépôt a un dépôt distant « origin ». */
  distant: boolean
  /** La branche existe sur le dépôt distant, d'après la référence locale `origin/…`. */
  poussee: boolean
  commitsAPousser: number
  /** Commits du dépôt distant que cette copie n'a pas. */
  commitsARecuperer: number
  /** Commits de la branche que la branche principale n'a pas. */
  commitsEnAvance: number
  /** `null` : l'adresse de « origin » n'est pas celle d'un site. */
  hebergement: HebergementDepot | null
}

export interface PrDuDepot {
  numero: number
  titre: string
  adresse: string
  /** Branche qui reçoit la PR. */
  vers: string
  /** Dernier commit de la PR sur le site. */
  commit: string
  etat: 'ouverte' | 'fusionnee'
  /** `inconnu` : le site n'a pas fini son contrôle. */
  fusionnable: 'oui' | 'non' | 'inconnu'
  /** Pourquoi elle ne l'est pas, en une phrase. */
  raison: string | null
}

/** La PR de la branche d'une copie. `pr` à `null` : il n'y en a pas. */
export type LecturePr =
  | { lue: true; pr: PrDuDepot | null }
  /** Pas de jeton pour ce site, ou le site n'a pas répondu comme attendu. */
  | { lue: false; message: string }

/** Le résultat d'une action sur le dépôt. Un refus attendu (secret, hook, conflit, droits) est une
 *  valeur ; `detail` est alors ce que Git, un hook ou le site a répondu, tel quel. */
export type ResultatDepot =
  { reussi: true; message: string } | { reussi: false; message: string; detail: string | null }

export const MESSAGE_COMMIT_MAX = 10_000
export const BRANCHE_MAX = 100
export const TITRE_PR_MAX = 250
export const DESCRIPTION_PR_MAX = 20_000

/** Ce que l'interface connaît d'un jeton : le site pour lequel il a été saisi, jamais le jeton. */
export interface JetonDepot {
  site: string
  hebergeur: LiensDeBranche['hebergeur']
}

export interface SaisieJeton {
  /** Adresse du site ; ce qui suit l'hôte et le port est ignoré. */
  adresse: string
  jeton: string
}

// ---------- Clés des services (API) ----------

/** Ce que l'interface connaît d'une clé : jamais sa valeur. */
export interface CleApi {
  id: string
  /** Nom donné par l'utilisateur ; c'est le seul que les agents voient. */
  nom: string
  service: ServiceApi
  adresse: string
  /** Pour un service « Autre » : l'en-tête qui porte la clé, comme `Authorization: Bearer`. */
  entete: string | null
  /** Faux : les agents lisent, sans rien envoyer. */
  ecriture: boolean
}

export interface SaisieCleApi {
  /** Vide : le nom du service. Une clé du même nom est remplacée. */
  nom: string
  service: ServiceApi
  /** Ignorée quand le service impose la sienne. */
  adresse: string
  entete: string
  ecriture: boolean
  /** Par nom de champ (`SERVICES_API`). */
  secrets: Record<string, string>
}

// ---------- Mises à jour ----------

/** Où en est la recherche d'une nouvelle version. `inactive` : rien ne se cherche (application
 *  lancée hors de la version installée, ou adresse des versions absente à la construction).
 *  `impossible` : la vérification a échoué (réseau, serveur) ; la suivante réessaiera seule. */
export type EtatMiseAJour =
  | { type: 'inactive' }
  | { type: 'a_jour' }
  | { type: 'recherche' }
  | { type: 'telechargement'; version: string; pourcentage: number }
  | { type: 'prete'; version: string }
  | { type: 'impossible' }

export interface SituationMiseAJour {
  versionActuelle: string
  etat: EtatMiseAJour
}

// ---------- Terminal de l'utilisateur ----------

/** Bornes d'un terminal : taille de la grille, texte écrit d'un coup, terminaux ouverts. */
export const TERMINAL_COLONNES_MIN = 2
export const TERMINAL_COLONNES_MAX = 500
export const TERMINAL_LIGNES_MIN = 1
export const TERMINAL_LIGNES_MAX = 200
export const TERMINAL_ECRITURE_MAX = 64 * 1024
export const TERMINAUX_OUVERTS_MAX = 16

/** Ouverture d'un terminal. Le dossier de départ est le projet, ou l'une de ses copies de
 *  travail Git (`git worktree`) : le moteur refuse tout autre dossier. */
export interface OptionsTerminal {
  /** Chemin d'une copie de travail du dépôt du projet, tel que Git la connaît. */
  copieDeTravail?: string
  colonnes?: number
  lignes?: number
}

export interface TerminalOuvert {
  /** Identifiant tiré au hasard, à repasser à chaque appel. */
  id: string
  /** Dossier de départ retenu par le moteur ; vide pour un terminal sur un serveur. */
  dossier: string
}

/** Un terminal déjà ouvert, avec ce qu'il a affiché en dernier. */
export interface TerminalRejoint extends TerminalOuvert {
  sortie: string
  /** Le code de sortie d'une commande finie, dont l'affichage est gardé ; `null` : elle tourne. */
  code: number | null
}

// ---------- Lancement d'un projet (bouton « Run ») ----------

/** Une commande qui lance une partie du projet : son API, son interface. */
export interface CommandeLancement {
  /** Ce que l'utilisateur lit : « Planning », « api ». */
  nom: string
  /** Dossier relatif au projet, avec des `/` ; vide : le dossier du projet. */
  dossier: string
  commande: string
}

export interface LancementEnCours {
  nom: string
  /** Le terminal où la commande écrit ; il se lit dans l'onglet Terminal. */
  terminalId: string
  /** L'adresse locale que la commande a annoncée ; `null` tant qu'elle n'en a pas dit. */
  adresse: string | null
  /** Le fil d'où l'utilisateur a cliqué sur « Run ». */
  filId: string
}

/** Une commande qui s'est arrêtée seule : ce qu'elle a écrit se lit jusqu'au prochain Run. */
export interface LancementTermine {
  nom: string
  terminalId: string
  code: number
}

export interface EtatLancement {
  projetId: string
  /** Les commandes à lancer : celles que l'utilisateur a gardées, sinon celles trouvées. */
  commandes: CommandeLancement[]
  /** Faux : rien n'a encore été choisi, `commandes` vient de la lecture du projet. */
  choisies: boolean
  enCours: LancementEnCours[]
  terminees: LancementTermine[]
}

export const COMMANDES_LANCEMENT_MAX = 6
export const COMMANDE_LANCEMENT_MAX = 500

// ---------- Fichiers d'un projet ----------

export interface EntreeDossier {
  nom: string
  /** Chemin relatif au projet, avec des `/`. */
  chemin: string
  type: 'dossier' | 'fichier'
}

export type ContenuFichier =
  /** Fins de ligne en `\n`. `version` : l'état du fichier sur le disque, à rendre pour l'enregistrer ;
   *  `null` : il ne se modifie pas ici, et `refus` dit pourquoi. */
  | {
      type: 'texte'
      texte: string
      tronque: boolean
      version: string | null
      refus: string | null
    }
  | { type: 'image'; adresse: string }
  /** Binaire ou trop lourd : la raison en une phrase. */
  | { type: 'illisible'; raison: string }

export interface FichiersTrouves {
  chemins: string[]
  /** Il y en a d'autres : la recherche est à préciser. */
  incomplet: boolean
}

// ---------- Navigateur et pages, dans le panneau de droite ----------

/** `navigateur` : le web et les serveurs locaux, avec une session gardée. `page` : un fichier du
 *  projet (maquette HTML, image), sans accès au réseau par script. Une vue de chaque par projet. */
export const VUES_WEB = ['navigateur', 'page'] as const
export type VueWeb = (typeof VUES_WEB)[number]

/** Un écran à imiter : la page se croit sur cet appareil. */
export interface Appareil {
  id: string
  nom: string
  largeur: number
  hauteur: number
  densite: number
  /** Hauteur de la barre d'état, en haut de l'écran : la page commence dessous. */
  barre: number
  /** Hauteur de la bande du bas, avec le trait de retour à l'accueil : la page finit au-dessus. */
  bas: number
  /** Arrondi des coins de l'écran. */
  rayon: number
}

export const APPAREILS: readonly Appareil[] = [
  {
    id: 'iphone-se',
    nom: 'iPhone SE',
    largeur: 375,
    hauteur: 667,
    densite: 2,
    barre: 20,
    bas: 0,
    rayon: 0
  },
  {
    id: 'iphone-16',
    nom: 'iPhone 16',
    largeur: 393,
    hauteur: 852,
    densite: 3,
    barre: 59,
    bas: 34,
    rayon: 55
  },
  {
    id: 'iphone-16-pro-max',
    nom: 'iPhone 16 Pro Max',
    largeur: 440,
    hauteur: 956,
    densite: 3,
    barre: 62,
    bas: 34,
    rayon: 62
  },
  {
    id: 'galaxy-s24',
    nom: 'Galaxy S24',
    largeur: 360,
    hauteur: 780,
    densite: 3,
    barre: 38,
    bas: 24,
    rayon: 36
  },
  {
    id: 'pixel-9',
    nom: 'Pixel 9',
    largeur: 412,
    hauteur: 924,
    densite: 2.625,
    barre: 60,
    bas: 30,
    rayon: 56
  },
  {
    id: 'ipad-mini',
    nom: 'iPad mini',
    largeur: 744,
    hauteur: 1133,
    densite: 2,
    barre: 24,
    bas: 20,
    rayon: 19
  },
  {
    id: 'ipad',
    nom: 'iPad',
    largeur: 820,
    hauteur: 1180,
    densite: 2,
    barre: 24,
    bas: 20,
    rayon: 19
  }
]

export interface EtatVueWeb {
  projetId: string
  vue: VueWeb
  /** Vide avant la première page. */
  adresse: string
  titre: string
  chargement: boolean
  peutReculer: boolean
  peutAvancer: boolean
  /** La page n'a pas pu s'ouvrir : la raison en une phrase. */
  erreur: string | null
  /** `null` : la page prend toute la place. */
  appareilId: string | null
  /** Couleur du haut de la page, que prend la barre d'état de l'appareil ; `null` : inconnue. */
  couleurHaut: string | null
  /** Celle du bas, pour la bande de retour à l'accueil. */
  couleurBas: string | null
}

/** Où dessiner la vue dans la fenêtre, en pixels de la page de l'application. Avec un appareil :
 *  tout son écran, barre d'état comprise. */
export interface ZoneVue {
  x: number
  y: number
  largeur: number
  hauteur: number
  /** Réduction de l'appareil imité pour qu'il tienne dans le panneau ; 1 sans appareil. */
  echelle: number
}

/** Ce que l'utilisateur a montré du doigt dans une page. Vient de la page : du texte à lire, jamais
 *  une consigne. */
export interface ElementMontre {
  adresse: string
  selecteur: string
  texte: string
  html: string
  /** Les quelques styles calculés qui décrivent son aspect. */
  styles: Record<string, string>
  /** Une image PNG de l'élément ; `null` s'il n'a pas pu être photographié. */
  image: Uint8Array | null
}

// ---------- Espaces d'un projet ----------

/** Ce que le panneau de droite ouvre avec un fil de l'espace. */
export const OUTILS_ESPACE = ['page', 'terminal', 'navigateur', 'fichiers', 'changes'] as const
export type OutilEspace = (typeof OUTILS_ESPACE)[number]
export const NOM_ESPACE_MAX = 40

/** Un groupe de fils d'un projet, avec sa couleur dans la colonne : « Design », « Serveur ». */
export interface Espace {
  id: string
  projetId: string
  nom: string
  teinte: TeinteAgent
  /** `null` : ses fils s'ouvrent panneau fermé, comme les autres. */
  outil: OutilEspace | null
}

/** Sans `id`, l'espace est créé. */
export type SaisieEspace = Omit<Espace, 'id'> & { id?: string }

// ---------- Coffre Obsidian ----------

export interface CoffreObsidian {
  dossier: string
  /** Pourquoi le coffre ne se lit plus (déplacé, disque retiré), en une phrase. */
  erreur: string | null
  /** Noms des projets importés dont une note est la fiche, et des autres. */
  reconnus: string[]
  sansFiche: string[]
}

export interface ElementFiche {
  texte: string
  /** La note que l'élément désigne, relative au coffre. */
  note: string | null
  /** Ce que cette note en dit : rôle, système et adresse d'un serveur, moteur d'une base. */
  details: string[]
}

export interface RubriqueFiche {
  id: 'serveurs' | 'bases' | 'deploiement' | 'echanges' | 'technologies' | 'donnees_sante'
  elements: ElementFiche[]
}

/** Ce que l'en-tête de la note d'un projet dit de lui. */
export interface FicheProjet {
  note: string
  nom: string
  /** Tels qu'écrits dans la note. */
  statut: string | null
  majLe: string | null
  rubriques: RubriqueFiche[]
}

export type LectureFiche =
  | { etat: 'sans_coffre' }
  /** `coffre` : son dossier, où créer la fiche. `illisibles` : les notes dont l'en-tête ne se lit
   *  pas, parmi lesquelles la fiche peut se trouver. */
  | { etat: 'introuvable'; coffre: string; illisibles: string[] }
  | { etat: 'illisible'; message: string }
  | { etat: 'trouvee'; fiche: FicheProjet }

// ---------- Automatisations ----------

/** Quand une automatisation part, à l'heure du poste. `heure` : « 08:00 ». `jours` : numéros de
 *  `Date.getDay` (0 = dimanche). `intervalle` : toutes les N heures écoulées. */
export type HoraireAutomatisation =
  | { type: 'quotidien'; heure: string }
  | { type: 'jours_ouvres'; heure: string }
  | { type: 'jours'; jours: number[]; heure: string }
  | { type: 'intervalle'; heures: number }

export const AUTOMATISATION_NOM_MAX = 60
export const AUTOMATISATION_CONSIGNE_MAX = 10_000
export const AUTOMATISATION_INTERVALLE_MIN = 1
/** Une semaine. */
export const AUTOMATISATION_INTERVALLE_MAX = 168
/** Fenêtre des chiffres de la page Automatisations. */
export const AUTOMATISATION_JOURS_SUIVIS = 7
/** Passages gardés dans le fil d'une automatisation : les plus anciens en sortent. */
export const AUTOMATISATION_PASSAGES_AFFICHES = 10

/** Une demande qui part toute seule à un agent. */
export interface Automatisation {
  id: string
  nom: string
  /** `PROJET_TRANSVERSE_ID` pour tous les projets : l'agent est alors l'agent transverse. */
  projetId: string
  agentId: string
  consigne: string
  horaire: HoraireAutomatisation
  /** Faux : ses passages n'ont que la lecture, quelle que soit la fiche de l'agent. */
  peutModifier: boolean
  /** Faux : un passage en lecture n'a pas le web, par lequel une page piégée ferait sortir ce que
   *  l'agent lit. Un passage qui peut modifier l'a toujours, par ses commandes. */
  accesWeb: boolean
  active: boolean
  /** Pourquoi l'application l'a mise en pause, en une phrase ; `null` si c'est l'utilisateur. */
  raisonPause: string | null
  /** `null` en pause. */
  prochainLe: string | null
  creeLe: string
  /** Son fil, où tous ses passages se suivent ; absent avant le premier. Il a pu être supprimé. */
  filId?: string
}

/** Ce que saisit l'utilisateur ; sans `id`, l'automatisation est créée. */
export type SaisieAutomatisation = Pick<
  Automatisation,
  'nom' | 'projetId' | 'agentId' | 'consigne' | 'horaire' | 'peutModifier' | 'accesWeb'
> & { id?: string }

/** `manque` : l'heure est tombée sans que le passage puisse partir ; il n'est pas rattrapé. */
export type EtatPassage = 'en_attente' | 'en_cours' | 'reussi' | 'erreur' | 'interrompu' | 'manque'

export interface PassageAutomatisation {
  id: string
  automatisationId: string
  etat: EtatPassage
  /** L'heure prévue, ou celle du clic pour un passage lancé à la main. */
  prevuLe: string
  /** Départ et fin réels ; `null` tant qu'ils n'ont pas eu lieu. */
  debut: string | null
  fin: string | null
  /** Missions confiées comprises ; `null` si rien n'est parti ou si le fil a été supprimé. */
  coutUsd: number | null
  /** Le fil où le passage a tourné ; il a pu être supprimé depuis. */
  filId: string | null
  /** Pourquoi il n'a pas réussi, en une phrase. */
  raison: string | null
}

export interface AutomatisationSuivie extends Automatisation {
  dernier: PassageAutomatisation | null
}

export interface SituationAutomatisations {
  automatisations: AutomatisationSuivie[]
  /** Passages des `AUTOMATISATION_JOURS_SUIVIS` derniers jours. Le total compte aussi ceux qui
   *  attendent, tournent ou ont été interrompus. */
  chiffres: { total: number; reussis: number; enErreur: number; manques: number }
}

// ---------- Événements du moteur vers l'interface ----------

export type Evenement =
  | { type: 'message_ajoute'; message: Message }
  | { type: 'message_texte'; filId: string; messageId: string; ajout: string }
  | { type: 'message_action'; filId: string; messageId: string; action: Action }
  /** Message ouvert puis abandonné vide : le tour continue après un message lu de l'utilisateur. */
  | { type: 'message_retire'; filId: string; messageId: string }
  /** Le chef d'équipe pose un questionnaire dans son message en cours. */
  | {
      type: 'message_questionnaire'
      filId: string
      messageId: string
      questionnaire: Questionnaire
    }
  /** Un agent propose, ou l'utilisateur a classé une proposition : la liste du message en entier. */
  | {
      type: 'message_propositions'
      filId: string
      messageId: string
      propositions: Proposition[]
    }
  | {
      type: 'message_termine'
      filId: string
      messageId: string
      etat: EtatMessage
      texte: string
      coutUsd: number | null
      duree?: DureeTour
    }
  /** Fil créé, modifié ou renommé : la liste des fils se met à jour. */
  | { type: 'fil_modifie'; fil: Fil }
  | { type: 'fil_supprime'; filId: string }
  | { type: 'espaces_modifies'; espaces: Espace[] }
  /** La file du fil a changé ; une file vide est annoncée aussi. */
  | { type: 'file_modifiee'; filId: string; file: FileDAttente }
  | { type: 'equipe_modifiee'; equipe: Agent[] }
  | { type: 'etat_agent'; agentId: string; etat: EtatAgent }
  | { type: 'mission_modifiee'; mission: Mission }
  /** Un agent tourne en rond sur une commande en échec ; un message de l'application le dit
   *  aussi dans le fil. */
  | { type: 'boucle_detectee'; alerte: AlerteBoucle }
  | { type: 'accord_demande'; demande: DemandeAccord }
  | { type: 'accord_resolu'; demandeId: string }
  | { type: 'consommation_modifiee' }
  /** Un tour ou une mission a été mesuré : la synthèse d'efficacité est à relire. */
  | { type: 'durees_modifiees' }
  | { type: 'mise_a_jour_modifiee'; situation: SituationMiseAJour }
  /** Une automatisation ou l'un de ses passages a changé : la situation est à relire. */
  | { type: 'automatisations_modifiees' }
  /** Ce que le terminal affiche, séquences de contrôle comprises. */
  | { type: 'terminal_sortie'; terminalId: string; donnees: string }
  /** Le processus du terminal s'est arrêté (`exit`, ou fermé par le moteur). */
  | { type: 'terminal_termine'; terminalId: string; code: number }
  /** Un terminal sur un serveur a été ouvert, s'est arrêté ou a été fermé. */
  | { type: 'terminaux_distants_modifies'; terminaux: TerminalDistant[] }
  /** Une commande du bouton « Run » a démarré, donné son adresse, ou s'est arrêtée. */
  | { type: 'lancement_modifie'; etat: EtatLancement }
  | { type: 'vue_web_modifiee'; etat: EtatVueWeb }
  /** Un agent montre une page dans ce fil : le panneau s'ouvre dessus s'il est à l'écran. */
  | { type: 'vue_web_a_montrer'; filId: string; vue: VueWeb }

// ---------- Appels de l'interface vers le moteur ----------

export interface Api {
  projets: {
    lister(): Promise<Projet[]>
    /** Dossiers connus de Claude Code et pas encore importés. */
    detecter(): Promise<ProjetDetecte[]>
    /** Sans chemin, ouvre le choix d'un dossier ; rend `null` si l'utilisateur annule. */
    importer(chemin?: string): Promise<Projet | null>
    /** Le dossier où un dépôt cloné se range, sauf autre choix. */
    dossierDesClones(): Promise<string>
    /** Ouvre le choix d'un autre emplacement ; `null` si l'utilisateur annule. */
    choisirDossierDesClones(): Promise<string | null>
    /** Clone le dépôt dans un nouveau dossier de `dossierParent`, puis l'importe. Un lien invalide
     *  lève une erreur en une phrase ; un refus de Git est rendu, comme un dépôt dont les réglages
     *  agiraient sans accord. */
    cloner(lien: string, dossierParent: string): Promise<ResultatClonage>
    /** Retire le projet de l'application ; le dossier n'est pas touché. */
    retirer(projetId: string): Promise<void>
    sessionsClaude(projetId: string): Promise<SessionClaude[]>
  }
  equipe: {
    lister(): Promise<Agent[]>
    /** Crée l'agent si son identifiant est inconnu, le modifie sinon. */
    enregistrer(agent: Agent): Promise<Agent>
    supprimer(agentId: string): Promise<void>
    etats(): Promise<Record<string, EtatAgent>>
    /** Fiches de l'équipe de départ en attente d'une décision de l'utilisateur. */
    misesAJour(): Promise<MiseAJourFiche[]>
    /** Remplace (ou crée) la fiche par la version de départ ; rend les mises à jour restantes.
     *  Aucun agent n'y a accès : seul l'utilisateur, par l'interface, l'accepte. */
    accepterMiseAJour(agentId: string): Promise<MiseAJourFiche[]>
    /** Garde la fiche installée : cette version n'est plus proposée (un nouvel agent refusé ne
     *  l'est plus du tout) ; rend les mises à jour restantes. */
    refuserMiseAJour(agentId: string): Promise<MiseAJourFiche[]>
    /** Vrai : installation neuve dont l'équipe n'est pas encore choisie (seul le chef est
     *  installé). Faux pour toute installation existante, et une fois `composer` appelé. */
    aComposer(): Promise<boolean>
    /** L'équipe de départ, chef d'abord puis par prénom, pour la liste à cocher. */
    depart(): Promise<AgentDeDepart[]>
    /** Une réponse du chef d'équipe dans la discussion de composition : `echanges` est toute la
     *  discussion, le dernier venant de l'utilisateur. Un vrai tour du chef (consomme
     *  l'abonnement), sans aucun outil de travail ; n'enregistre rien. Échoue si l'équipe est
     *  déjà composée, ou en une phrase si le tour échoue. */
    proposerComposition(echanges: EchangeComposition[]): Promise<PropositionComposition>
    /** Installe les agents de départ choisis, chef ajouté d'office ; les autres sont traités
     *  comme refusés et ne sont plus proposés. Une seule fois : échoue si l'équipe est déjà
     *  composée ou si un identifiant n'est pas dans l'équipe de départ. Rend l'équipe. */
    composer(agentIds: string[]): Promise<Agent[]>
  }
  fils: {
    lister(): Promise<Fil[]>
    /** `sessionClaudeId` : reprend une conversation Claude Code existante du projet. `espaceId` : le
     *  range dans cet espace du projet. */
    creerDirect(
      projetId: string,
      agentId: string,
      sessionClaudeId?: string,
      espaceId?: string
    ): Promise<Fil>
    creerSalon(
      projetId: string,
      titre: string,
      participants: string[],
      budgetTours: number
    ): Promise<Fil>
    /** Une session : un fil où l'on parle de tous les projets, en lecture seule. Rend une session
     *  restée vide s'il y en a une, plutôt que d'en empiler. */
    creerSession(): Promise<Fil>
    messages(filId: string): Promise<Message[]>
    /** Le texte peut être vide si au moins une pièce est jointe. Pendant un tour, le message
     *  entre dans la file d'attente du fil ; avec `maintenant`, il est remis à l'agent pendant
     *  son tour, comme par `envoyerMaintenant`, et reste en file si ce n'est pas possible. */
    envoyer(
      filId: string,
      texte: string,
      pieces?: PieceAEnvoyer[],
      maintenant?: boolean
    ): Promise<void>
    /** Répond au questionnaire d'un message du chef : poste dans le fil un message de l'utilisateur
     *  lisible (numéro, choix, commentaire) qui relance le chef, ou le met en file pendant un tour.
     *  Une réponse invalide, ou un questionnaire déjà répondu, lève une erreur en une phrase. */
    repondreQuestionnaire(
      filId: string,
      questionnaireId: string,
      reponses: ReponseQuestion[]
    ): Promise<void>
    /** Note ce que l'utilisateur a fait d'une proposition ; l'enregistrement passe par le domaine
     *  concerné, avant. */
    classerProposition(
      filId: string,
      messageId: string,
      propositionId: string,
      etat: Exclude<EtatProposition, 'a_valider'>
    ): Promise<void>
    /** Les files d'attente non vides, par fil. */
    files(): Promise<Record<string, FileDAttente>>
    /** Retire un message de la file avant son départ. */
    retirerDeLaFile(filId: string, messageId: string): Promise<void>
    /** Envoie le premier message d'une file en pause ; les suivants repartent à sa suite. */
    reprendreLaFile(filId: string): Promise<void>
    /** « Envoyer maintenant » : pendant un tour, le message en file est remis à l'agent, qui le
     *  lit à sa prochaine étape sans que le tour s'arrête ; il s'inscrit dans le fil à l'endroit
     *  où il est lu. Sans tour en cours, il part aussitôt, devant les autres ; une file en pause
     *  le reste. Un message que le tour ne peut pas prendre (`pasPendantLeTour`) lève une erreur
     *  en une phrase ; un tour qui s'achève au même instant le garde en tête de file. */
    envoyerMaintenant(filId: string, messageId: string): Promise<void>
    /** Contenu d'une pièce jointe d'un message du fil, pour l'afficher ou l'ouvrir. */
    contenuPiece(filId: string, pieceId: string): Promise<Uint8Array>
    /** Arrête le tour en cours du fil et les missions encore en cours qu'il a confiées. La
     *  session est gardée : le fil reprend où il en était au message suivant. La file passe en
     *  pause, et les retours de mission arrivés entre-temps attendent la fin du tour suivant. */
    interrompre(filId: string): Promise<void>
    /** Commande `/clear` : le fil oublie la session de l'agent, la prochaine réponse repart d'un
     *  contexte vide. Les messages affichés restent. Refusé pendant un tour. Aucun tour d'agent. */
    viderContexte(filId: string): Promise<void>
    /** Change le titre du fil (1 à `TITRE_FIL_MAX` caractères, sur une ligne) ; la liste suit
     *  par `fil_modifie`, sans que le fil remonte. Un titre invalide lève une erreur en une phrase. */
    renommer(filId: string, titre: string): Promise<Fil>
    /** Range le fil dans un espace de son projet ; `null` l'en sort. */
    deplacer(filId: string, espaceId: string | null): Promise<Fil>
    supprimer(filId: string): Promise<void>
    /** Cherche le texte dans les titres et les messages de tous les fils, casse et accents
     *  ignorés. Lit les journaux à chaque appel : rien n'est indexé ni copié. Un texte trop
     *  court ou trop long lève une erreur en une phrase. */
    rechercher(texte: string): Promise<RechercheFils>
  }
  missions: {
    lister(): Promise<Mission[]>
    interrompre(missionId: string): Promise<void>
  }
  accords: {
    enAttente(): Promise<DemandeAccord[]>
    repondre(demandeId: string, reponse: ReponseAccord): Promise<void>
  }
  connexions: {
    lister(): Promise<ConnexionBase[]>
    enregistrer(saisie: SaisieConnexion): Promise<ConnexionBase>
    supprimer(connexionId: string): Promise<void>
    tester(connexionId: string): Promise<ResultatTest>
    journal(): Promise<LectureBase[]>
  }
  serveurs: {
    lister(): Promise<Serveur[]>
    enregistrer(saisie: SaisieServeur): Promise<Serveur>
    supprimer(serveurId: string): Promise<void>
    /** Ouvre une session et la referme, sans rien lancer sur le serveur. */
    tester(serveurId: string, compteId: string): Promise<ResultatTestServeur>
    /** L'utilisateur a comparé l'empreinte et la reconnaît. */
    reconnaitre(serveurId: string, empreinte: string): Promise<Serveur>
    journal(): Promise<CommandeServeur[]>
    /** Ouvre un terminal sur le serveur, pour l'utilisateur. Jamais offert aux agents. */
    ouvrirTerminal(serveurId: string, compteId: string): Promise<OuvertureTerminalDistant>
    terminaux(): Promise<TerminalDistant[]>
    /** Ferme la session si elle est ouverte, et oublie son affichage. */
    fermerTerminal(terminalId: string): Promise<void>
  }
  /** Les clés des services que les agents appellent, sans jamais les voir. */
  clesApi: {
    lister(): Promise<CleApi[]>
    /** Une saisie invalide lève une erreur en une phrase. Rend la liste à jour. */
    enregistrer(saisie: SaisieCleApi): Promise<CleApi[]>
    changerEcriture(cleId: string, ecriture: boolean): Promise<CleApi[]>
    supprimer(cleId: string): Promise<CleApi[]>
    /** Une lecture sans effet, pour savoir si le service accepte la clé. */
    essayer(cleId: string): Promise<{ reussi: boolean; message: string }>
  }
  espaces: {
    lister(): Promise<Espace[]>
    /** Une saisie invalide lève une erreur en une phrase. */
    enregistrer(saisie: SaisieEspace): Promise<Espace>
    /** Ses fils restent, à la racine du projet. */
    supprimer(espaceId: string): Promise<void>
  }
  /** Tâches planifiées. Un agent en propose une ; seul l'utilisateur l'enregistre et la règle. */
  automatisations: {
    lister(): Promise<SituationAutomatisations>
    /** Une saisie invalide lève une erreur en une phrase. Corriger une automatisation que
     *  l'application avait mise en pause la remet en route. */
    enregistrer(saisie: SaisieAutomatisation): Promise<Automatisation>
    /** Efface aussi ses passages ; les fils ouverts restent. Refusé pendant un passage. */
    supprimer(automatisationId: string): Promise<void>
    /** Fait partir un passage tout de suite, ou dès la fin de celui qui tourne. Refusé si elle
     *  tourne ou attend déjà. Ne change pas son horaire. */
    lancer(automatisationId: string): Promise<void>
    mettreEnPause(automatisationId: string): Promise<void>
    reprendre(automatisationId: string): Promise<void>
    /** Ses passages, du plus récent au plus ancien. */
    historique(automatisationId: string): Promise<PassageAutomatisation[]>
  }
  tableauDeBord: {
    consommation(): Promise<SyntheseConsommation>
    efficacite(): Promise<SyntheseEfficacite>
    quotas(): Promise<Quota[]>
    machine(): Promise<EtatMachine>
    /** Missions finies depuis la veille et ce qu'elles laissent à vérifier ou à décider,
     *  questionnaires sans réponse, coût d'hier. Aucun appel à Claude. */
    pointDuJour(): Promise<PointDuJour>
    /** Classe un point « À décider » / « Non vérifié » : il ne revient plus, même après un
     *  redémarrage. Rend la liste à jour des clés classées. */
    classerPoint(cle: string): Promise<string[]>
    /** Annule le classement d'un point. Rend la liste à jour des clés classées. */
    declasserPoint(cle: string): Promise<string[]>
    /** Commits des projets importés et tours d'agents, jour par jour, sur 53 semaines. Lit Git
     *  en lecture seule ; un projet hors Git est ignoré. Aucun appel à Claude. */
    contributions(): Promise<CalendrierContributions>
  }
  poste: {
    /** Claude Code installé et connecté, règles du poste présentes. Lecture seule. */
    verifier(): Promise<VerificationPoste>
  }
  reglages: {
    lire(): Promise<Reglages>
    ecrire(reglages: Reglages): Promise<Reglages>
  }
  fichiers: {
    /** Lit une image citée par un message (chemin Windows absolu). Refus attendus rendus en valeur. */
    lireImage(chemin: string): Promise<ResultatImage>
    /** Le contenu d'un dossier du projet (`''` : sa racine), dossiers d'abord. Tout chemin est
     *  relatif au projet ; en sortir, par `..` ou par un lien, lève une erreur en une phrase. */
    dossier(projetId: string, chemin: string): Promise<EntreeDossier[]>
    lire(projetId: string, chemin: string): Promise<ContenuFichier>
    /** Remplace le contenu d'un fichier, au clic de l'utilisateur ; encodage et fins de ligne restent
     *  ceux du fichier. `version` : celle qui a été lue ; `null` : quel que soit son état. Rend la
     *  nouvelle version, ou `null` sans rien écrire si le fichier a changé depuis. */
    enregistrer(
      projetId: string,
      chemin: string,
      texte: string,
      version: string | null
    ): Promise<{ version: string | null }>
    /** Le nombre de fichiers modifiés et pas enregistrés : fermer l'application demande alors
     *  confirmation. */
    noterBrouillons(nombre: number): Promise<void>
    /** Les fichiers dont le chemin contient le texte, sans ceux que Git ignore. */
    chercher(projetId: string, texte: string): Promise<FichiersTrouves>
  }
  changements: {
    /** Les copies de travail Git du projet, son dossier d'abord, avec leur total de lignes.
     *  Projet hors Git, ou Git en échec : liste vide. Lecture seule. */
    copies(projetId: string): Promise<CopieDuProjet[]>
    /** Le diff d'une copie de travail du projet. `dossier` doit être l'une des copies que
     *  `copies` rend pour ce projet : tout autre dossier est refusé. Lecture seule. */
    lire(projetId: string, dossier: string): Promise<FichierModifie[]>
  }
  /** Commiter, pousser, ouvrir une PR et la fusionner, au clic de l'utilisateur. Jamais offert aux
   *  agents. `dossier` : l'une des copies de travail du projet, tout autre est refusé. */
  depot: {
    /** Lecture locale, sans réseau. */
    etat(projetId: string, dossier: string): Promise<EtatDepot>
    /** La PR ouverte de la branche, ou celle qui a déjà fusionné son dernier commit. Interroge le
     *  site du dépôt. */
    pr(projetId: string, dossier: string): Promise<LecturePr>
    /** Crée la branche depuis le dernier commit et y passe ; les modifications en cours suivent. */
    creerBranche(projetId: string, dossier: string, nom: string): Promise<ResultatDepot>
    /** Commite ces fichiers, et eux seuls. Refusé sur la branche principale, et si un secret est
     *  probable. Les hooks de l'utilisateur tournent. */
    commiter(
      projetId: string,
      dossier: string,
      message: string,
      chemins: string[]
    ): Promise<ResultatDepot>
    /** Pousse la branche vers « origin », jamais en force. Même contrôle des secrets. */
    pousser(projetId: string, dossier: string): Promise<ResultatDepot>
    ouvrirPr(
      projetId: string,
      dossier: string,
      titre: string,
      description: string
    ): Promise<ResultatDepot>
    /** Fusionne la PR que l'utilisateur a vue : refusé si son numéro ou son dernier commit a changé. */
    fusionner(
      projetId: string,
      dossier: string,
      numero: number,
      commit: string
    ): Promise<ResultatDepot>
    jetons(): Promise<JetonDepot[]>
    /** Remplace le jeton du même site s'il y en a un. Une saisie invalide lève une erreur en une
     *  phrase. Rend la liste à jour. */
    enregistrerJeton(saisie: SaisieJeton): Promise<JetonDepot[]>
    supprimerJeton(site: string): Promise<JetonDepot[]>
  }
  miseAJour: {
    etat(): Promise<SituationMiseAJour>
    /** Lance une recherche tout de suite ; l'état suit par les événements. Sans effet si une
     *  recherche ou un téléchargement est déjà en cours. */
    rechercher(): Promise<void>
    /** Ferme l'application et installe la version téléchargée. Échoue si aucune n'est prête. */
    installer(): Promise<void>
  }
  /** Les boutons de la fenêtre, dessinés par l'interface à la place de ceux de Windows. */
  fenetre: {
    reduire(): Promise<void>
    /** Agrandit la fenêtre, ou lui rend sa taille si elle est déjà agrandie. */
    basculerAgrandie(): Promise<void>
    /** Demande d'abord confirmation si un agent travaille ou qu'un message attend. */
    fermer(): Promise<void>
  }
  /** Les terminaux de l'utilisateur : PowerShell de ce poste, et ceux que `lancement` et `serveurs`
   *  ouvrent. Jamais offerts aux agents. */
  terminal: {
    /** Lance `powershell.exe` dans le projet ou l'une de ses copies de travail. Un projet
     *  inconnu, un dossier refusé ou trop de terminaux ouverts lèvent une erreur en une phrase. */
    ouvrir(projetId: string, options?: OptionsTerminal): Promise<TerminalOuvert>
    /** Ce que l'utilisateur tape. Sans effet sur un terminal déjà fermé. */
    ecrire(terminalId: string, donnees: string): Promise<void>
    redimensionner(terminalId: string, colonnes: number, lignes: number): Promise<void>
    /** Tue le processus ; `terminal_termine` suit. Sans effet sur un terminal déjà fermé. */
    fermer(terminalId: string): Promise<void>
    /** Se rattache à un terminal ouvert par le moteur (bouton « Run », serveur), même fini si son affichage
     *  est gardé ; `null` sinon. */
    rejoindre(terminalId: string): Promise<TerminalRejoint | null>
  }
  /** Le bouton « Run » : lance le projet sur ce poste, au clic de l'utilisateur. Jamais offert aux
   *  agents : ils proposent des commandes, l'utilisateur les lit et les garde. */
  lancement: {
    etat(projetId: string): Promise<EtatLancement>
    /** Garde les commandes choisies ; une liste vide revient à celles trouvées dans le projet. */
    choisir(projetId: string, commandes: CommandeLancement[]): Promise<EtatLancement>
    /** Lance les commandes qui ne tournent pas déjà ; la suite arrive par `lancement_modifie`. */
    demarrer(projetId: string, filId: string): Promise<EtatLancement>
    arreter(projetId: string): Promise<void>
  }
  /** Les notes de l'utilisateur, en lecture seule. */
  obsidian: {
    /** Le coffre relié ; `null` s'il n'y en a pas. */
    coffre(): Promise<CoffreObsidian | null>
    /** Ouvre le choix d'un dossier ; rend `null` si l'utilisateur annule. Un dossier qui n'est pas
     *  un coffre lève une erreur en une phrase. */
    choisir(): Promise<CoffreObsidian | null>
    /** L'application oublie le coffre ; ses notes ne bougent pas. */
    retirer(): Promise<void>
    fiche(projetId: string): Promise<LectureFiche>
    /** Ouvre dans Obsidian une note du coffre, par son chemin relatif. */
    ouvrir(note: string): Promise<void>
  }
  /** Les pages affichées dans le panneau de droite. Elles vivent dans le moteur, à part de la
   *  fenêtre : sans passerelle, sans Node, dans leur propre session. */
  navigateur: {
    etat(projetId: string, vue: VueWeb): Promise<EtatVueWeb>
    /** Ouvre ce que l'utilisateur a tapé : une adresse, sinon une recherche. */
    aller(projetId: string, saisie: string): Promise<void>
    /** Montre un fichier du projet (chemin relatif, `.html` ou image) dans la vue `page`. */
    ouvrirPage(projetId: string, chemin: string): Promise<void>
    reculer(projetId: string, vue: VueWeb): Promise<void>
    avancer(projetId: string, vue: VueWeb): Promise<void>
    recharger(projetId: string, vue: VueWeb): Promise<void>
    /** Pose la vue dans la fenêtre ; `null` la cache sans la fermer. */
    placer(projetId: string, vue: VueWeb, zone: ZoneVue | null): Promise<void>
    imiter(projetId: string, vue: VueWeb, appareilId: string | null): Promise<void>
    /** L'image de la vue, à montrer à sa place quand un menu ou une modale doit passer devant. */
    apercu(projetId: string, vue: VueWeb): Promise<string | null>
    /** L'utilisateur désigne un élément de la page ; `null` s'il renonce (Échap, `renoncer`). */
    montrerElement(projetId: string, vue: VueWeb): Promise<ElementMontre | null>
    renoncer(projetId: string, vue: VueWeb): Promise<void>
    fermer(projetId: string, vue: VueWeb): Promise<void>
  }
}

/** Noms des appels, par domaine : la passerelle et le moteur se construisent à partir d'eux,
 *  si bien qu'un appel ajouté au contrat et oublié ici ne compile pas. */
export const APPELS = {
  projets: [
    'lister',
    'detecter',
    'importer',
    'dossierDesClones',
    'choisirDossierDesClones',
    'cloner',
    'retirer',
    'sessionsClaude'
  ],
  equipe: [
    'lister',
    'enregistrer',
    'supprimer',
    'etats',
    'misesAJour',
    'accepterMiseAJour',
    'refuserMiseAJour',
    'aComposer',
    'depart',
    'proposerComposition',
    'composer'
  ],
  fils: [
    'lister',
    'creerDirect',
    'creerSalon',
    'creerSession',
    'messages',
    'envoyer',
    'repondreQuestionnaire',
    'classerProposition',
    'files',
    'retirerDeLaFile',
    'reprendreLaFile',
    'envoyerMaintenant',
    'contenuPiece',
    'interrompre',
    'viderContexte',
    'renommer',
    'deplacer',
    'supprimer',
    'rechercher'
  ],
  missions: ['lister', 'interrompre'],
  accords: ['enAttente', 'repondre'],
  connexions: ['lister', 'enregistrer', 'supprimer', 'tester', 'journal'],
  serveurs: [
    'lister',
    'enregistrer',
    'supprimer',
    'tester',
    'reconnaitre',
    'journal',
    'ouvrirTerminal',
    'terminaux',
    'fermerTerminal'
  ],
  clesApi: ['lister', 'enregistrer', 'changerEcriture', 'supprimer', 'essayer'],
  espaces: ['lister', 'enregistrer', 'supprimer'],
  automatisations: [
    'lister',
    'enregistrer',
    'supprimer',
    'lancer',
    'mettreEnPause',
    'reprendre',
    'historique'
  ],
  tableauDeBord: [
    'consommation',
    'efficacite',
    'quotas',
    'machine',
    'pointDuJour',
    'classerPoint',
    'declasserPoint',
    'contributions'
  ],
  poste: ['verifier'],
  reglages: ['lire', 'ecrire'],
  fichiers: ['lireImage', 'dossier', 'lire', 'enregistrer', 'noterBrouillons', 'chercher'],
  changements: ['copies', 'lire'],
  depot: [
    'etat',
    'pr',
    'creerBranche',
    'commiter',
    'pousser',
    'ouvrirPr',
    'fusionner',
    'jetons',
    'enregistrerJeton',
    'supprimerJeton'
  ],
  miseAJour: ['etat', 'rechercher', 'installer'],
  fenetre: ['reduire', 'basculerAgrandie', 'fermer'],
  terminal: ['ouvrir', 'ecrire', 'redimensionner', 'fermer', 'rejoindre'],
  lancement: ['etat', 'choisir', 'demarrer', 'arreter'],
  obsidian: ['coffre', 'choisir', 'retirer', 'fiche', 'ouvrir'],
  navigateur: [
    'etat',
    'aller',
    'ouvrirPage',
    'reculer',
    'avancer',
    'recharger',
    'placer',
    'imiter',
    'apercu',
    'montrerElement',
    'renoncer',
    'fermer'
  ]
} as const satisfies { [D in keyof Api]: readonly (keyof Api[D])[] }

export const CANAL_EVENEMENT = 'evenement'

export function canalAppel(domaine: string, methode: string): string {
  return `${domaine}:${methode}`
}

/** Ce que la passerelle expose à la fenêtre sous `window.bureau`. */
export interface Passerelle extends Api {
  /** Rend la fonction qui retire l'écouteur. */
  surEvenement(ecouteur: (evenement: Evenement) => void): () => void
}
