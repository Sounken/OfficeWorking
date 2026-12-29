import type { McpSdkServerConfigWithInstance } from '@anthropic-ai/claude-agent-sdk'
import type { AgentDuTour } from './outils-integres'
import type { Action, Agent, ContexteFil, DureeTour, Projet } from '@shared/contrat'
import type { Boucle } from './boucle'
import type { EntreeDuTour } from './entree'

/** Ce qu'un agent a sous la main pendant un tour, du plus large au plus léger.
 *  `travail` : tous les outils de Claude Code, avec les règles et les hooks du poste.
 *  `discussion` : lecture seule du projet, pour en parler dans un salon.
 *  `transverse` : lecture seule de tous les projets et de l'application, seul avec l'utilisateur ;
 *  rien qui sorte du poste, car les fils peuvent contenir des données lues dans une base.
 *  `moderation` : aucun outil hors ceux de l'application, contexte minimal : une décision
 *  de modérateur coûte ainsi cent fois moins de contexte qu'un tour de travail. */
export type ProfilTour = 'travail' | 'discussion' | 'transverse' | 'moderation'

export interface DemandeTour {
  agent: AgentDuTour
  /** L'équipe entière : chaque agent sait ainsi qui interpeller. */
  equipe: Agent[]
  projet: Projet
  profil: ProfilTour
  texte: string
  /** Session Claude Code à reprendre ; `null` pour en ouvrir une. */
  sessionClaudeId: string | null
  filId: string | null
  missionId: string | null
  /** Vrai : l'agent écrit dans les fichiers d'interface sans demander l'accord. */
  interfaceAutorisee: boolean
  /** Outils de l'application offerts pendant ce tour : serveurs en processus, par nom. */
  outils: Record<string, McpSdkServerConfigWithInstance>
  /** Dossiers hors du projet que l'agent lit sans demander : les pièces jointes du fil.
   *  Rien d'autre n'y est élargi ; une écriture y suit les règles habituelles. */
  dossiersEnLecture: readonly string[]
  /** Consignes propres à ce tour, ajoutées à celles de l'agent (règles du salon, mission). */
  consignesDuTour: string | null
  /** Moment (ms depuis l'époque) où ce qui lance le tour est entré en file : message envoyé
   *  pendant un tour précédent, retour de mission. Absent : parti aussitôt. */
  enFileDepuis?: number
  signal: AbortSignal
  /** Entrée du tour, pour lui remettre des messages pendant qu'il dure (« Envoyer
   *  maintenant ») ; absente, la question part seule. La séance la ferme à la fin du tour. */
  entree?: EntreeDuTour
  surTexte(ajout: string): void
  surAction(action: Action): void
  /** Appelé quand l'agent relance la même commande en échec (`boucle.ts`). Le tour continue. */
  surBoucle?(boucle: Boucle): void
  /** L'agent vient de lire un message remis (`remiseId`, rendu par `entree.remettre`) : ce qui
   *  suit dans la réponse vient après lui. Le texte de `surTexte` et de `ResultatTour.texte`
   *  repart de zéro à cet instant. */
  surMessageLu?(remiseId: string): void
}

export interface ResultatTour {
  etat: 'termine' | 'interrompu' | 'erreur'
  /** La réponse depuis le dernier message remis lu, ou depuis le début du tour. */
  texte: string
  /** Session à reprendre au tour suivant ; `null` si elle n'a pas pu s'ouvrir. */
  sessionClaudeId: string | null
  coutUsd: number
  /** Taille du contexte après le dernier appel de l'agent ; `null` si le tour n'en a fait aucun. */
  contexte: ContexteFil | null
  /** Le temps du tour, attentes comprises. */
  duree: DureeTour
  /** En cas d'erreur : ce qui s'est passé, en une phrase. */
  erreur: string | null
}
