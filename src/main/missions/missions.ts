import type { Api } from '@shared/contrat'
import { serviceFils } from '../fils/fils'
import { listerMissions, missionParId } from './registre'

export const serviceMissions: Api['missions'] = {
  async lister() {
    return listerMissions()
  },
  /** Arrête le tour qui mène la mission ; sa fin la marque « interrompue ». */
  async interrompre(missionId) {
    const mission = missionParId(missionId)
    if (!mission) throw new Error("Cette mission n'existe pas.")
    // Une mission finie a rendu son fil : un tour en cours y est une conversation de
    // l'utilisateur avec l'agent, pas la mission.
    if (mission.etat !== 'en_cours') return
    await serviceFils.interrompre(mission.filId)
  }
}
