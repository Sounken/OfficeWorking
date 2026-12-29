import type { EtatAgent, Fil, Mission } from '@shared/contrat'
import { creerMagasin, texteGarde } from '@renderer/lib/magasin'
import { activiteDansLeFil, etatDe } from './selecteurs'

// Ce que chaque fil signale dans la colonne, et ceux qui ont bougé depuis qu'on les a ouverts.
// Les fils lus sont gardés par la fenêtre seulement : c'est un repère d'affichage, le moteur n'en a pas l'usage.

export interface FilsLus {
  /** Première utilisation : un fil plus ancien, jamais ouvert depuis, ne compte pas comme non lu. */
  depuis: string
  /** Pour chaque fil ouvert, sa date de modification à ce moment-là. */
  vus: Record<string, string>
}

/** Fils retenus au plus : les plus anciennement modifiés sortent. */
const VUS_MAX = 500

export function relireFilsLus(brut: string | null, maintenant: string): FilsLus {
  const neuf: FilsLus = { depuis: maintenant, vus: {} }
  if (!brut) return neuf
  try {
    const lu = JSON.parse(brut) as Partial<FilsLus>
    if (typeof lu.depuis !== 'string' || typeof lu.vus !== 'object' || lu.vus === null) return neuf
    const vus = Object.entries(lu.vus).filter(([, date]) => typeof date === 'string')
    return { depuis: lu.depuis, vus: Object.fromEntries(vus) }
  } catch {
    return neuf
  }
}

export function estNonLu(fil: Pick<Fil, 'id' | 'modifieLe'>, lus: FilsLus): boolean {
  return fil.modifieLe > (lus.vus[fil.id] ?? lus.depuis)
}

/** L'état d'un fil, du plus pressant au plus calme : un accord à donner, une réponse à donner, une
 *  réponse à lire, un travail en cours, plus rien. */
const SIGNAUX_PAR_URGENCE = [
  'attend_accord',
  'attend_reponse',
  'non_lu',
  'travaille',
  'calme'
] as const
export type SignalFil = (typeof SIGNAUX_PAR_URGENCE)[number]

/** Les missions en cours parties du fil comptent comme lui : la colonne peut les cacher. */
export function signalDuFil(
  fil: Pick<Fil, 'id' | 'modifieLe' | 'participants' | 'attendReponse'>,
  etats: Record<string, EtatAgent>,
  missions: readonly Pick<Mission, 'filOrigineId' | 'filId' | 'agentId' | 'etat'>[],
  lus: FilsLus,
  filOuvert: string | undefined
): SignalFil {
  const enMission = missions.filter(
    (mission) => mission.filOrigineId === fil.id && mission.etat === 'en_cours'
  )
  const activites = [
    activiteDansLeFil(etatDe(etats, fil.participants[0]), fil.id),
    ...enMission.map((mission) => activiteDansLeFil(etatDe(etats, mission.agentId), mission.filId))
  ]
  if (activites.includes('attend_accord')) return 'attend_accord'
  if (fil.attendReponse) return 'attend_reponse'
  if (enMission.length > 0 || activites.some((activite) => activite !== 'libre')) return 'travaille'
  return fil.id !== filOuvert && estNonLu(fil, lus) ? 'non_lu' : 'calme'
}

/** Le signal d'un groupe replié, qui cache ses fils : le plus pressant des leurs. */
export function signalDuGroupe(signaux: readonly SignalFil[]): SignalFil {
  return SIGNAUX_PAR_URGENCE.find((signal) => signaux.includes(signal)) ?? 'calme'
}

/** Note le fil comme lu jusqu'à cette date ; rend le même objet s'il l'était déjà. */
export function avecFilLu(lus: FilsLus, fil: Pick<Fil, 'id' | 'modifieLe'>): FilsLus {
  if ((lus.vus[fil.id] ?? '') >= fil.modifieLe) return lus
  const vus = Object.entries({ ...lus.vus, [fil.id]: fil.modifieLe })
    .sort(([, a], [, b]) => b.localeCompare(a))
    .slice(0, VUS_MAX)
  return { ...lus, vus: Object.fromEntries(vus) }
}

const CLE = 'officeworking.fils-lus'
const magasin = creerMagasin<FilsLus>(CLE, (brut) => relireFilsLus(brut, new Date().toISOString()))
// La date de départ s'écrit dès la première fois : sinon elle avancerait à chaque ouverture.
if (typeof window !== 'undefined' && texteGarde(CLE) === null) {
  magasin.ecrire(magasin.lire())
}

export const useFilsLus = magasin.utiliser

export function marquerLu(fil: Pick<Fil, 'id' | 'modifieLe'>): void {
  const suivants = avecFilLu(magasin.lire(), fil)
  if (suivants !== magasin.lire()) magasin.ecrire(suivants)
}
