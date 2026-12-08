import type { McpSdkServerConfigWithInstance } from '@anthropic-ai/claude-agent-sdk'
import type { Action, Agent, ContexteFil, DureeTour, Projet } from '@shared/contrat'
import type { Boucle } from './boucle'

/** Ce qu'un agent a sous la main pendant un tour, du plus large au plus léger.
 *  `travail` : tous les outils de Claude Code, avec les règles et les hooks du poste.
 *  `discussion` : lecture seule du projet, pour en parler dans un salon.
 *  `moderation` : aucun outil hors ceux de l'application, contexte minimal : une décision
 *  de modérateur coûte ainsi cent fois moins de contexte qu'un tour de travail. */
export type ProfilTour = 'travail' | 'discussion' | 'moderation'

export interface DemandeTour {
  agent: Agent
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
  surTexte(ajout: string): void
  surAction(action: Action): void
  /** Appelé quand l'agent relance la même commande en échec (`boucle.ts`). Le tour continue. */
  surBoucle?(boucle: Boucle): void
}

export interface ResultatTour {
  etat: 'termine' | 'interrompu' | 'erreur'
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
