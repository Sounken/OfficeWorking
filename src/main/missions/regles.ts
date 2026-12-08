import type { EtatMission, Mission } from '@shared/contrat'
import type { ResultatTour } from '../seance/types'

// Règles de la fin d'une mission : fonctions pures, sans stockage ni diffusion.

/** État de la mission selon la fin du tour qui la menait. */
export function etatFinalDeMission(etatDuTour: ResultatTour['etat']): EtatMission {
  switch (etatDuTour) {
    case 'termine':
      return 'livree'
    case 'erreur':
      return 'echouee'
    case 'interrompu':
      return 'interrompue'
  }
}

/** Ce que dit l'application dans le fil d'origine quand la mission se termine, suivi des
 *  fichiers qu'elle a touchés quand le moteur les connaît. */
export function annonceDeRetour(mission: Mission, prenomAgent: string): string {
  const texte = texteDeRetour(mission, prenomAgent)
  return mission.fichiersTouches ? `${texte}\n\n${mission.fichiersTouches}` : texte
}

function texteDeRetour(mission: Mission, prenomAgent: string): string {
  const titre = `« ${mission.titre} »`
  switch (mission.etat) {
    case 'livree':
      return mission.compteRendu
        ? `Mission ${titre} livrée par ${prenomAgent}.\n\n${mission.compteRendu}`
        : `Mission ${titre} livrée par ${prenomAgent}, sans compte rendu.`
    case 'echouee':
      return `Mission ${titre} en échec : ${prenomAgent} n'a pas pu la mener au bout.\n\n${mission.compteRendu ?? 'Aucune explication.'}`
    case 'interrompue':
      return `Mission ${titre} interrompue avant la fin : ${prenomAgent} s'est arrêté. Son travail est dans le fil de la mission.`
    case 'en_cours':
      throw new Error(`La mission ${mission.id} est encore en cours : elle n'a rien à annoncer.`)
  }
}

const FERMEE_PENDANT_LA_MISSION = "L'application a été fermée pendant la mission."

/** Une mission encore « en cours » à l'ouverture de l'application est morte avec la séance
 *  précédente : elle devient « interrompue ». Rend la même liste si rien ne change. */
export function missionsApresRedemarrage(missions: Mission[], maintenant: string): Mission[] {
  if (!missions.some((mission) => mission.etat === 'en_cours')) return missions
  return missions.map((mission) =>
    mission.etat === 'en_cours'
      ? {
          ...mission,
          etat: 'interrompue',
          fin: maintenant,
          compteRendu: mission.compteRendu ?? FERMEE_PENDANT_LA_MISSION
        }
      : mission
  )
}
