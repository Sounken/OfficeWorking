import type { EtatAgent, Fil } from '@shared/contrat'
import { creerMagasin, texteGarde } from '@renderer/lib/magasin'
import { etatDe, occupeDansLeFil } from './selecteurs'

// Les fils qui ont bougé depuis qu'on les a ouverts, comme la pastille bleue de Raycast Agents.
// Gardé par la fenêtre seulement : c'est un repère d'affichage, le moteur n'en a pas l'usage.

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

/** Ce qu'un fil a à dire à qui ne le regarde pas. */
export type SignalFil = 'attend_accord' | 'non_lu'

/** Rien pour le fil ouvert, ni pendant que l'agent y travaille : rien n'est encore à lire. */
export function signalDuFil(
  fil: Pick<Fil, 'id' | 'modifieLe' | 'participants'>,
  etats: Record<string, EtatAgent>,
  lus: FilsLus,
  filOuvert: string | undefined
): SignalFil | null {
  if (fil.id === filOuvert) return null
  const etat = etatDe(etats, fil.participants[0])
  if (occupeDansLeFil(etat, fil.id)) {
    return etat.activite === 'attend_accord' ? 'attend_accord' : null
  }
  return estNonLu(fil, lus) ? 'non_lu' : null
}

/** Le signal d'un projet replié, qui cache ses fils : un accord attendu passe avant un fil non lu. */
export function signalDuProjet(signaux: (SignalFil | null)[]): SignalFil | null {
  if (signaux.includes('attend_accord')) return 'attend_accord'
  return signaux.includes('non_lu') ? 'non_lu' : null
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
