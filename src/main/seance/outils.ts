import type { McpSdkServerConfigWithInstance } from '@anthropic-ai/claude-agent-sdk'
import type { Agent } from '@shared/contrat'
import { serveurCanal } from '../canal/outils'
import { serveurBases } from '../connexions/outil'
import { serveurEquipe, type ActionsEquipe, type ContexteEquipe } from '../equipe/outils-equipe'

type Outils = Record<string, McpSdkServerConfigWithInstance>

/** Le serveur de lecture des bases, sauf pour un agent en lecture seule : il garde `WebSearch` et
 *  `WebFetch`, et une page piégée pourrait lui faire envoyer le résultat d'une requête dans une
 *  adresse. Sans `bases`, il n'a rien de sensible à y envoyer. */
function basesDe(agent: Agent): Outils {
  return agent.lectureSeule ? {} : { bases: serveurBases(agent.id) }
}

/** Outils de l'application pour un tour de travail : lire une base (sauf en lecture seule),
 *  solliciter l'équipe, écrire au canal.
 *  `actions` vient de celui qui mène le tour : confier une mission, c'est lancer un autre
 *  tour, et seul le meneur des tours sait le faire. */
export function outilsDeTravail(contexte: ContexteEquipe, actions: ActionsEquipe): Outils {
  return {
    ...basesDe(contexte.agent),
    canal: serveurCanal(contexte.agent.id, contexte.projet),
    equipe: serveurEquipe(contexte, actions)
  }
}

/** Outils de l'application pour une discussion : lire une base (sauf en lecture seule), rien de plus. */
export function outilsDeDiscussion(agent: Agent): Outils {
  return basesDe(agent)
}
