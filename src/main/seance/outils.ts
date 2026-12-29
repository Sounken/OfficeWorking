import type { McpSdkServerConfigWithInstance } from '@anthropic-ai/claude-agent-sdk'
import type { Agent } from '@shared/contrat'
import { serveurBases } from '../connexions/outil'
import { serveurEquipe, type ActionsEquipe, type ContexteEquipe } from '../equipe/outils-equipe'
import { serveurNavigateur } from '../navigateur/outil'
import { serveurRemplissage, type ActionsRemplissage } from '../remplissage/outil'
import { serveurServeurs } from '../serveurs/outil'
import {
  aLeNavigateur,
  aLeRemplissage,
  aLOutilDesBases,
  aLOutilDesServeurs
} from './outils-integres'

type Outils = Record<string, McpSdkServerConfigWithInstance>

export type ActionsDuTour = ActionsEquipe & ActionsRemplissage

/** Le serveur de lecture des bases, pour qui l'a (`aLOutilDesBases`) : la consigne qui en parle
 *  suit la même règle. */
function basesDe(agent: Agent): Outils {
  return aLOutilDesBases(agent) ? { bases: serveurBases(agent.id) } : {}
}

/** L'exécution sur un serveur, pour un tour de travail seulement : jamais dans une discussion. */
function serveursDe({ agent, projet, filId, missionId }: ContexteEquipe): Outils {
  if (!aLOutilDesServeurs(agent)) return {}
  return { serveurs: serveurServeurs({ agentId: agent.id, projetId: projet.id, filId, missionId }) }
}

/** Le navigateur et les pages du panneau, pour un tour de travail seulement. */
function navigateurDe({ agent, projet, filId, missionId }: ContexteEquipe): Outils {
  if (!aLeNavigateur(agent)) return {}
  const contexte = { agentId: agent.id, projetId: projet.id, filId, missionId }
  return { navigateur: serveurNavigateur(contexte, projet.chemin) }
}

/** Outils de l'application pour un tour de travail : lire une base et lancer une commande sur un
 *  serveur, conduire le navigateur du panneau, remplir l'application (sauf en lecture seule), solliciter
 *  l'équipe.
 *  `actions` vient de celui qui mène le tour : confier une mission, c'est lancer un autre
 *  tour, et seul le meneur des tours sait le faire. */
export function outilsDeTravail(contexte: ContexteEquipe, actions: ActionsDuTour): Outils {
  return {
    ...basesDe(contexte.agent),
    ...serveursDe(contexte),
    ...navigateurDe(contexte),
    ...(aLeRemplissage(contexte.agent)
      ? { remplissage: serveurRemplissage(contexte, actions) }
      : {}),
    equipe: serveurEquipe(contexte, actions)
  }
}

/** Outils de l'application pour une discussion : lire une base (sauf en lecture seule), rien de plus. */
export function outilsDeDiscussion(agent: Agent): Outils {
  return basesDe(agent)
}
