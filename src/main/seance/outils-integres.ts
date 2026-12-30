import type { Agent } from '@shared/contrat'
import type { ProfilTour } from './types'

/** Un agent tel qu'il travaille dans un fil (`agentPourLeFil`). */
export type AgentDuTour = Agent & {
  /** Rien ne sort du poste : ni recherche, ni page web, ni partage réseau. */
  sansWeb?: boolean
}

/** Les outils de Claude Code qu'une séance offre à un agent. Chaque outil offert pèse dans le
 *  contexte de départ (descriptions comprises) : les autres, dont ceux du poste qui n'ont rien à
 *  voir avec un projet (notifications, tâches planifiées, worktrees, messagerie entre sessions),
 *  ne sont pas offerts. Les outils de l'application, eux, viennent de `mcpServers`. */

const OUTILS_DE_LECTURE = ['Read', 'Grep', 'Glob']

const OUTILS_DE_TRAVAIL = [
  ...OUTILS_DE_LECTURE,
  'Edit',
  'Write',
  'Bash',
  'PowerShell',
  // Les sous-agents : `Agent` est le nom actuel de l'ancien `Task`.
  'Agent',
  'WebSearch',
  'WebFetch'
]

/** Un agent en lecture seule lit et cherche sur le web, sans rien modifier ni lancer. */
const OUTILS_EN_LECTURE_SEULE = [...OUTILS_DE_LECTURE, 'WebSearch', 'WebFetch']

/** Un agent en lecture seule n'a pas le serveur `bases` (`outils.ts`) : il garde `WebSearch` et
 *  `WebFetch`, par lesquels une page piégée pourrait faire sortir le résultat d'une requête. */
export function aLOutilDesBases(agent: Agent): boolean {
  return !agent.lectureSeule
}

/** Même raison, plus forte : une commande sur un serveur peut le modifier. */
export function aLOutilDesServeurs(agent: Agent): boolean {
  return !agent.lectureSeule
}

/** Même raison : un service rend des données, et peut être modifié. */
export function aLOutilDesClesApi(agent: Agent): boolean {
  return !agent.lectureSeule
}

/** Même raison : cliquer dans une page peut y modifier quelque chose. */
export function aLeNavigateur(agent: Agent): boolean {
  return !agent.lectureSeule
}

/** Même raison : un espace se crée, et une proposition engage l'utilisateur. */
export function aLeRemplissage(agent: Agent): boolean {
  return !agent.lectureSeule
}

/** Qui peut lancer des sous-agents : la consigne qui en parle suit la même règle. */
export function aLesSousAgents(agent: Agent): boolean {
  return outilsDeTravailDe(agent).includes('Agent')
}

/** Les outils de Claude Code d'un tour. Hors du travail, la fiche de l'agent ne compte pas : le fil
 *  transverse n'a rien qui sorte du poste, même tenu par un agent qui a tout ailleurs. */
export function outilsDuProfil(profil: ProfilTour, agent: AgentDuTour): string[] {
  switch (profil) {
    case 'travail':
      return outilsDeTravailDe(agent)
    case 'discussion':
    case 'transverse':
      return OUTILS_DE_LECTURE
    case 'moderation':
      return []
  }
}

/** Les outils d'un agent au travail. `Skill` s'ajoute pour le chef et pour qui a des skills : sans
 *  lui, l'option `skills` n'offrirait rien. */
export function outilsDeTravailDe(agent: AgentDuTour): string[] {
  const lecture = agent.sansWeb ? OUTILS_DE_LECTURE : OUTILS_EN_LECTURE_SEULE
  const outils = agent.lectureSeule ? lecture : OUTILS_DE_TRAVAIL
  return agent.estChef || agent.skills.length > 0 ? [...outils, 'Skill'] : outils
}
