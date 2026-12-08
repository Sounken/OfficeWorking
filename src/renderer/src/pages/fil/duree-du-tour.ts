import type { Message, Mission } from '@shared/contrat'
import { formaterDuree } from '@renderer/lib/format'

// La ligne de durée sous une réponse du chef d'équipe : le temps de son tour et celui des
// missions de l'équipe qui s'y rattachent. Fonctions pures.

export interface PartEquipe {
  agentId: string
  /** Somme des missions finies ; `null` si l'une court encore. */
  dureeMs: number | null
}

/** Fin d'un message d'agent terminé : son départ plus la durée de son tour (sa date seule pour
 *  un message écrit avant la mesure). */
function finDuMessage(message: Message): number {
  return Date.parse(message.date) + (message.duree?.totalMs ?? 0)
}

/** Les missions du fil lancées pendant le tour, ou terminées depuis la fin du tour d'agent
 *  précédent : un retour de mission relance le chef, qui en rend compte dans ce tour. Une
 *  mission par agent au plus dans la ligne : ses missions s'additionnent. */
export function equipeDuTour(
  message: Message,
  messages: readonly Message[],
  missions: readonly Mission[]
): PartEquipe[] {
  if (!message.duree) return []
  const debut = Date.parse(message.date)
  const fin = debut + message.duree.totalMs
  const rang = messages.findIndex((m) => m.id === message.id)
  const precedent = messages
    .slice(0, Math.max(0, rang))
    .findLast((m) => m.auteur.type === 'agent' && m.etat !== 'en_cours')
  const depuis = precedent ? finDuMessage(precedent) : Number.NEGATIVE_INFINITY

  const parAgent = new Map<string, PartEquipe>()
  const rattachees = missions
    .filter((mission) => {
      if (mission.filOrigineId !== message.filId) return false
      const lancee = Date.parse(mission.debut)
      const terminee = mission.fin === null ? null : Date.parse(mission.fin)
      return (
        (lancee >= debut && lancee <= fin) ||
        (terminee !== null && terminee > depuis && terminee <= fin)
      )
    })
    .sort((a, b) => a.debut.localeCompare(b.debut))

  for (const mission of rattachees) {
    const duree =
      mission.fin === null ? null : Math.max(0, Date.parse(mission.fin) - Date.parse(mission.debut))
    const connue = parAgent.get(mission.agentId)
    parAgent.set(mission.agentId, {
      agentId: mission.agentId,
      dureeMs:
        connue === undefined
          ? duree
          : connue.dureeMs === null || duree === null
            ? null
            : connue.dureeMs + duree
    })
  }
  return [...parAgent.values()]
}

/** « 12 min · équipe : Léa 8 min, Darryl en cours », avec les attentes quand il y en a eu. */
export function ligneDeDuree(
  message: Message,
  equipe: readonly PartEquipe[],
  nomDe: (agentId: string) => string
): string | null {
  if (!message.duree) return null
  const { totalMs, attenteAccordMs, attenteFileMs } = message.duree
  const attentes = [
    attenteAccordMs > 0 ? `dont ${formaterDuree(attenteAccordMs)} d’attente d’accord` : null,
    attenteFileMs > 0 ? `${formaterDuree(attenteFileMs)} en file avant` : null
  ].filter((morceau) => morceau !== null)
  const tour =
    attentes.length > 0
      ? `${formaterDuree(totalMs)} (${attentes.join(', ')})`
      : formaterDuree(totalMs)
  if (equipe.length === 0) return tour
  const parts = equipe.map(
    (part) =>
      `${nomDe(part.agentId)} ${part.dureeMs === null ? 'en cours' : formaterDuree(part.dureeMs)}`
  )
  return `${tour} · équipe : ${parts.join(', ')}`
}
