import type { DemandeAccord, EtatAgent, Mission } from '@shared/contrat'

// Ce que le bloc « Missions » de l'accueil montre : fonctions pures, testées à part.
// Seulement les missions qui courent : celles qui sont finies (livrées, échouées,
// interrompues) sont dans le point du jour, et ne se répètent pas ici.

/** L'état d'une mission active tel que l'accueil le montre. `en_file` : la mission est
 *  enregistrée mais son tour n'a pas encore commencé (l'agent n'est occupé nulle part). */
export type EtatSuivi = 'attend_accord' | 'en_cours' | 'en_file'

export interface MissionSuivie {
  mission: Mission
  etat: EtatSuivi
  /** Début de la mission. */
  depuis: string
}

/** Ordre d'affichage : ce qui attend l'utilisateur d'abord. */
const RANG: Record<EtatSuivi, number> = {
  attend_accord: 0,
  en_cours: 1,
  en_file: 2
}

function etatDe(
  mission: Mission,
  accords: readonly DemandeAccord[],
  etats: Readonly<Record<string, EtatAgent>>
): EtatSuivi {
  const attend = accords.some(
    (demande) => demande.missionId === mission.id || demande.filId === mission.filId
  )
  if (attend) return 'attend_accord'
  // Les tours partent tout de suite et en parallèle : un agent occupé ailleurs mène aussi
  // cette mission. Seul un agent libre n'a pas encore commencé.
  const activite = etats[mission.agentId]?.activite ?? 'libre'
  return activite === 'libre' ? 'en_file' : 'en_cours'
}

/** Les missions qui courent, triées par état, puis de la plus récente à la plus ancienne. */
export function missionsActives(
  missions: readonly Mission[],
  accords: readonly DemandeAccord[],
  etats: Readonly<Record<string, EtatAgent>>
): MissionSuivie[] {
  return missions
    .filter((mission) => mission.etat === 'en_cours')
    .map((mission) => ({ mission, etat: etatDe(mission, accords, etats), depuis: mission.debut }))
    .sort((a, b) => RANG[a.etat] - RANG[b.etat] || b.depuis.localeCompare(a.depuis))
}

/** Durée écoulée, courte : « 3 min », « 1 h 05 », « 2 j ». Moins d'une minute : « < 1 min ». */
export function dureeEcoulee(depuis: string, maintenant: number): string {
  const minutes = Math.max(0, Math.floor((maintenant - Date.parse(depuis)) / 60_000))
  if (minutes < 1) return '< 1 min'
  if (minutes < 60) return `${minutes} min`
  const heures = Math.floor(minutes / 60)
  if (heures < 24) return `${heures} h ${String(minutes % 60).padStart(2, '0')}`
  return `${Math.floor(heures / 24)} j`
}
