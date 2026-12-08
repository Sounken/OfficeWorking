import type { DemandeAccord, EtatAgent, Mission } from '@shared/contrat'

// Ce que le bloc « Missions » de l'accueil montre : fonctions pures, testées à part.

/** L'état d'une mission tel que l'accueil le montre. `en_file` : la mission est enregistrée mais
 *  son tour n'a pas encore commencé (l'agent n'est occupé nulle part). */
export type EtatSuivi = 'attend_accord' | 'en_cours' | 'en_file' | 'echouee' | 'livree'

export interface MissionSuivie {
  mission: Mission
  etat: EtatSuivi
  /** Début pour une mission qui court, fin pour une mission terminée. */
  depuis: string
}

/** Une mission terminée reste visible ce temps-là après sa fin. */
export const DUREE_RECENTE_MS = 24 * 60 * 60 * 1000

/** Ordre d'affichage : ce qui attend l'utilisateur d'abord, ce qui est fini en dernier. */
const RANG: Record<EtatSuivi, number> = {
  attend_accord: 0,
  en_cours: 1,
  en_file: 2,
  echouee: 3,
  livree: 4
}

function etatDe(
  mission: Mission,
  accords: readonly DemandeAccord[],
  etats: Readonly<Record<string, EtatAgent>>
): EtatSuivi | null {
  switch (mission.etat) {
    case 'en_cours': {
      const attend = accords.some(
        (demande) => demande.missionId === mission.id || demande.filId === mission.filId
      )
      if (attend) return 'attend_accord'
      // Les tours partent tout de suite et en parallèle : un agent occupé ailleurs mène aussi
      // cette mission. Seul un agent libre n'a pas encore commencé.
      const activite = etats[mission.agentId]?.activite ?? 'libre'
      return activite === 'libre' ? 'en_file' : 'en_cours'
    }
    case 'livree':
      return 'livree'
    case 'echouee':
      return 'echouee'
    case 'interrompue':
      // Arrêtée par l'utilisateur, ou par la fermeture de l'application : il le sait déjà.
      return null
  }
}

/** Les missions à montrer : toutes celles qui courent, et celles finies depuis moins d'un
 *  jour. Triées par état, puis de la plus récente à la plus ancienne. */
export function missionsSuivies(
  missions: readonly Mission[],
  accords: readonly DemandeAccord[],
  etats: Readonly<Record<string, EtatAgent>>,
  maintenant: number
): MissionSuivie[] {
  const suivies: MissionSuivie[] = []
  for (const mission of missions) {
    const etat = etatDe(mission, accords, etats)
    if (etat === null) continue
    const depuis = mission.etat === 'en_cours' ? mission.debut : (mission.fin ?? mission.debut)
    if (mission.etat !== 'en_cours' && maintenant - Date.parse(depuis) > DUREE_RECENTE_MS) continue
    suivies.push({ mission, etat, depuis })
  }
  return suivies.sort((a, b) => RANG[a.etat] - RANG[b.etat] || b.depuis.localeCompare(a.depuis))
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
