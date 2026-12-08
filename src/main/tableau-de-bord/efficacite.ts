import type {
  DureesMoyennes,
  DureeTour,
  EfficaciteAgent,
  Mission,
  MissionLongue,
  SyntheseEfficacite
} from '@shared/contrat'

// Fichier sans Electron : la mesure des tours et la synthèse d'efficacité se testent seules.

/** Un tour d'agent mesuré, tel qu'il est écrit dans le journal des durées : des temps et des
 *  identifiants, jamais le contenu de la conversation. */
export interface TourMesure {
  /** Fin du tour, au format ISO. */
  date: string
  agentId: string
  projetId: string
  filId: string | null
  missionId: string | null
  etat: 'termine' | 'interrompu' | 'erreur'
  totalMs: number
  attenteAccordMs: number
  attenteFileMs: number
}

const FENETRE_MS = 7 * 24 * 60 * 60 * 1000
const MISSIONS_LONGUES = 5

function positif(ms: number): number {
  return Number.isFinite(ms) && ms > 0 ? Math.round(ms) : 0
}

/** Le temps d'un tour à partir de ses instants (en millisecondes depuis l'époque). Une horloge
 *  qui recule ne donne jamais de durée négative, et l'attente d'accord, comprise dans le tour,
 *  ne le dépasse pas. */
export function mesurerTour(instants: {
  debut: number
  fin: number
  attenteAccordMs: number
  /** Moment où le message qui lance le tour est entré en file ; `null` s'il est parti aussitôt. */
  enFileDepuis: number | null
}): DureeTour {
  const totalMs = positif(instants.fin - instants.debut)
  return {
    totalMs,
    attenteAccordMs: Math.min(positif(instants.attenteAccordMs), totalMs),
    attenteFileMs:
      instants.enFileDepuis === null ? 0 : positif(instants.debut - instants.enFileDepuis)
  }
}

/** Durée d'une mission terminée, de son départ à sa fin ; `null` si elle court encore ou si
 *  ses dates sont illisibles. */
export function dureeDeMission(mission: Pick<Mission, 'debut' | 'fin'>): number | null {
  if (mission.fin === null) return null
  const ms = Date.parse(mission.fin) - Date.parse(mission.debut)
  return Number.isFinite(ms) ? Math.max(0, ms) : null
}

interface Cumul {
  nombre: number
  totalMs: number
}

const VIDE: Cumul = { nombre: 0, totalMs: 0 }

function ajouter(cumul: Cumul, ms: number): Cumul {
  return { nombre: cumul.nombre + 1, totalMs: cumul.totalMs + ms }
}

function moyennes(cumul: Cumul): DureesMoyennes {
  return {
    nombre: cumul.nombre,
    moyenneMs: cumul.nombre === 0 ? 0 : Math.round(cumul.totalMs / cumul.nombre)
  }
}

interface CumulAgent {
  tours: Cumul
  missions: Cumul
  attenteAccordMs: number
  attenteFileMs: number
}

/** Ce que le tableau de bord montre des sept derniers jours (glissants). Une mission
 *  interrompue n'y compte pas : sa durée dit quand on l'a arrêtée (ou fermé l'application). */
export function synthetiserEfficacite(
  tours: readonly TourMesure[],
  missions: readonly Mission[],
  maintenant: Date
): SyntheseEfficacite {
  const depuis = maintenant.getTime() - FENETRE_MS
  const dansLaFenetre = (iso: string): boolean => {
    const instant = Date.parse(iso)
    return instant >= depuis && instant <= maintenant.getTime()
  }

  const parAgent = new Map<string, CumulAgent>()
  const cumulDe = (agentId: string): CumulAgent => {
    const connu = parAgent.get(agentId)
    if (connu) return connu
    const nouveau: CumulAgent = {
      tours: VIDE,
      missions: VIDE,
      attenteAccordMs: 0,
      attenteFileMs: 0
    }
    parAgent.set(agentId, nouveau)
    return nouveau
  }

  let toursTous = VIDE
  let missionsToutes = VIDE
  let attenteAccordMs = 0
  let attenteFileMs = 0

  for (const tour of tours) {
    if (!dansLaFenetre(tour.date)) continue
    const agent = cumulDe(tour.agentId)
    agent.tours = ajouter(agent.tours, positif(tour.totalMs))
    agent.attenteAccordMs += positif(tour.attenteAccordMs)
    agent.attenteFileMs += positif(tour.attenteFileMs)
    toursTous = ajouter(toursTous, positif(tour.totalMs))
    attenteAccordMs += positif(tour.attenteAccordMs)
    attenteFileMs += positif(tour.attenteFileMs)
  }

  const longues: MissionLongue[] = []
  for (const mission of missions) {
    if (mission.etat === 'en_cours' || mission.etat === 'interrompue') continue
    if (mission.fin === null || !dansLaFenetre(mission.fin)) continue
    const dureeMs = dureeDeMission(mission)
    if (dureeMs === null) continue
    const agent = cumulDe(mission.agentId)
    agent.missions = ajouter(agent.missions, dureeMs)
    missionsToutes = ajouter(missionsToutes, dureeMs)
    longues.push({
      missionId: mission.id,
      titre: mission.titre,
      agentId: mission.agentId,
      etat: mission.etat,
      dureeMs,
      attenteAccordMs: positif(mission.attenteAccordMs ?? 0),
      fin: mission.fin
    })
  }

  const poids = (cumul: CumulAgent): number => cumul.tours.totalMs + cumul.attenteFileMs
  const agents: EfficaciteAgent[] = [...parAgent]
    .sort(([idA, a], [idB, b]) => poids(b) - poids(a) || idA.localeCompare(idB))
    .map(([agentId, cumul]) => ({
      agentId,
      tours: moyennes(cumul.tours),
      missions: moyennes(cumul.missions),
      attenteAccordMs: cumul.attenteAccordMs,
      attenteFileMs: cumul.attenteFileMs
    }))

  return {
    tours: moyennes(toursTous),
    missions: moyennes(missionsToutes),
    attenteAccordMs,
    attenteFileMs,
    parAgent: agents,
    missionsLongues: longues
      .sort((a, b) => b.dureeMs - a.dureeMs || b.fin.localeCompare(a.fin))
      .slice(0, MISSIONS_LONGUES)
  }
}
