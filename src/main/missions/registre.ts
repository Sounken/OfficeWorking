import { randomUUID } from 'crypto'
import type { Mission } from '@shared/contrat'
import { diffuser } from '../noyau/diffusion'
import { cheminDonnees, ecrireJson, lireJson } from '../noyau/stockage'
import { missionsApresRedemarrage } from './regles'

// La liste des missions, à part du service : les fils créent et terminent une mission ici
// sans dépendre de `missions.ts`, qui lui-même interrompt le tour d'un fil.

/** Faux tant que les missions laissées « en cours » par la séance précédente n'ont pas été
 *  closes : elles le sont à la première lecture. */
let missionsPrecedentesCloses = false

function fichierMissions(): string {
  return cheminDonnees('missions.json')
}

function lireMissions(): Mission[] {
  const missions = lireJson<Mission[]>(fichierMissions(), [])
  if (missionsPrecedentesCloses) return missions
  missionsPrecedentesCloses = true
  const closes = missionsApresRedemarrage(missions, new Date().toISOString())
  if (closes !== missions) ecrireJson(fichierMissions(), closes)
  return closes
}

/** Les plus récentes d'abord. */
export function listerMissions(): Mission[] {
  return lireMissions().sort((a, b) => b.debut.localeCompare(a.debut))
}

export function missionParId(missionId: string): Mission | undefined {
  return lireMissions().find((mission) => mission.id === missionId)
}

export type NouvelleMission = Pick<
  Mission,
  'titre' | 'consigne' | 'agentId' | 'projetId' | 'filOrigineId' | 'filId' | 'toucheInterface'
>

/** Enregistre la mission, en cours dès maintenant, et l'annonce à l'interface. */
export function creerMission(nouvelle: NouvelleMission): Mission {
  const mission: Mission = {
    ...nouvelle,
    id: randomUUID(),
    etat: 'en_cours',
    debut: new Date().toISOString(),
    fin: null,
    compteRendu: null,
    coutUsd: 0
  }
  ecrireJson(fichierMissions(), [...lireMissions(), mission])
  diffuser({ type: 'mission_modifiee', mission })
  return mission
}

export type ChangementMission = Partial<
  Pick<Mission, 'etat' | 'fin' | 'compteRendu' | 'coutUsd' | 'fichiersTouches'>
>

/** Applique le changement à la mission et l'annonce à l'interface. */
export function mettreAJourMission(missionId: string, changement: ChangementMission): Mission {
  const missions = lireMissions()
  const rang = missions.findIndex((mission) => mission.id === missionId)
  if (rang === -1) {
    throw new Error(`La mission ${missionId} est introuvable : elle ne peut pas être mise à jour.`)
  }
  const mission: Mission = { ...missions[rang], ...changement }
  missions[rang] = mission
  ecrireJson(fichierMissions(), missions)
  diffuser({ type: 'mission_modifiee', mission })
  return mission
}
