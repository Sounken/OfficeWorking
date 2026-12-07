// Ce que les agents ont à se dire dans le bureau, tiré des missions : celui qui confie une
// mission va la donner à son collègue, qui revient lui dire qu'elle est finie. Les phrases
// reprennent le vrai titre de la mission ; rien n'est demandé à Claude.
import type { Agent, Fil, Mission } from '@shared/contrat'
import type { Echange } from './simulation'

/** Celui qui a confié la mission : l'agent du fil d'où elle est partie ; dans un salon, le chef
 *  d'équipe, qui le modère. */
function donneurDe(
  mission: Mission,
  fils: readonly Fil[],
  equipe: readonly Agent[]
): string | null {
  const origine = fils.find((fil) => fil.id === mission.filOrigineId)
  const direct = origine?.type === 'direct' ? origine.participants[0] : undefined
  return direct ?? equipe.find((agent) => agent.estChef)?.id ?? null
}

/** Les échanges des missions confiées ou rendues depuis `depuis` (millisecondes) : celles
 *  d'avant le lancement ne se rejouent pas. */
export function echangesDesMissions(
  missions: readonly Mission[],
  fils: readonly Fil[],
  equipe: readonly Agent[],
  depuis: number
): Echange[] {
  const prenom = (id: string): string => equipe.find((agent) => agent.id === id)?.nom ?? ''
  const echanges: Echange[] = []
  for (const mission of missions) {
    const donneur = donneurDe(mission, fils, equipe)
    if (donneur === null || donneur === mission.agentId) continue
    if (Date.parse(mission.debut) >= depuis) {
      echanges.push({
        id: `${mission.id}:confiee`,
        de: donneur,
        vers: mission.agentId,
        texte: `${prenom(mission.agentId)}, une mission : ${mission.titre}`,
        reponse: 'Je m’en occupe.'
      })
    }
    const rendue = mission.etat === 'livree' || mission.etat === 'echouee'
    if (!rendue || mission.fin === null || Date.parse(mission.fin) < depuis) continue
    const livree = mission.etat === 'livree'
    echanges.push({
      id: `${mission.id}:rendue`,
      de: mission.agentId,
      vers: donneur,
      texte: livree ? `C’est fait : ${mission.titre}` : `Je bloque sur : ${mission.titre}`,
      reponse: livree ? `Merci ${prenom(mission.agentId)}.` : 'On regarde ça ensemble.'
    })
  }
  return echanges
}
