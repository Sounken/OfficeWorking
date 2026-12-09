// Claude Code annonce, à la fin de chaque tour, le coût cumulé de toute la session, tours
// précédents compris. Le coût d'un tour est donc la différence avec le cumul connu.

import type { DetailJetons } from '../tableau-de-bord/synthese'

export interface ConsommationModele {
  jetons: number
  coutUsd: number
  /** Entrée, sortie, lecture et écriture en cache. Absent d'un cumul enregistré avant que le
   *  détail soit gardé. */
  detail?: DetailJetons
}

export interface Cumul {
  coutUsd: number
  modeles: Record<string, ConsommationModele>
}

const CUMUL_NUL: Cumul = { coutUsd: 0, modeles: {} }
const DETAIL_NUL: DetailJetons = { entree: 0, sortie: 0, lectureCache: 0, ecritureCache: 0 }

/** Une session reprise repart parfois de zéro : un total plus petit que le précédent est
 *  alors lui-même la part du tour. */
function difference(total: number, precedent: number): number {
  return total >= precedent ? total - precedent : total
}

/** Le détail du tour. Sans détail dans le cumul précédent d'un modèle déjà vu, la part du tour
 *  ne se calcule pas : elle reste absente plutôt que fausse. */
function detailDuTour(
  total: ConsommationModele,
  precedent: ConsommationModele | undefined
): DetailJetons | undefined {
  if (!total.detail) return undefined
  if (precedent && !precedent.detail) return undefined
  const avant = precedent?.detail ?? DETAIL_NUL
  // Même règle que pour le total : un compte reparti de zéro est lui-même la part du tour.
  if (precedent && total.jetons < precedent.jetons) return total.detail
  return {
    entree: Math.max(0, total.detail.entree - avant.entree),
    sortie: Math.max(0, total.detail.sortie - avant.sortie),
    lectureCache: Math.max(0, total.detail.lectureCache - avant.lectureCache),
    ecritureCache: Math.max(0, total.detail.ecritureCache - avant.ecritureCache)
  }
}

/** Ce que le tour qui vient de finir a consommé.
 *  `precedent` vaut `null` quand l'application n'a encore jamais vu cette session : pour une
 *  session neuve, tout le total est du tour ; pour une session reprise d'ailleurs, la part
 *  du passé est inconnue, et le tour compte pour zéro plutôt que pour tout l'historique. */
export function partDuTour(total: Cumul, precedent: Cumul | null, sessionReprise: boolean): Cumul {
  if (!precedent) return sessionReprise ? CUMUL_NUL : total
  const modeles: Record<string, ConsommationModele> = {}
  for (const [modele, consommation] of Object.entries(total.modeles)) {
    const connu = precedent.modeles[modele]
    const avant = connu ?? { jetons: 0, coutUsd: 0 }
    const detail = detailDuTour(consommation, connu)
    const part: ConsommationModele = {
      jetons: difference(consommation.jetons, avant.jetons),
      coutUsd: difference(consommation.coutUsd, avant.coutUsd),
      ...(detail ? { detail } : {})
    }
    if (part.jetons > 0 || part.coutUsd > 0) modeles[modele] = part
  }
  return { coutUsd: difference(total.coutUsd, precedent.coutUsd), modeles }
}
