// Claude Code annonce, à la fin de chaque tour, le coût cumulé de toute la session, tours
// précédents compris. Le coût d'un tour est donc la différence avec le cumul connu.

export interface ConsommationModele {
  jetons: number
  coutUsd: number
}

export interface Cumul {
  coutUsd: number
  modeles: Record<string, ConsommationModele>
}

const CUMUL_NUL: Cumul = { coutUsd: 0, modeles: {} }

/** Une session reprise repart parfois de zéro : un total plus petit que le précédent est
 *  alors lui-même la part du tour. */
function difference(total: number, precedent: number): number {
  return total >= precedent ? total - precedent : total
}

/** Ce que le tour qui vient de finir a consommé.
 *  `precedent` vaut `null` quand l'application n'a encore jamais vu cette session : pour une
 *  session neuve, tout le total est du tour ; pour une session reprise d'ailleurs, la part
 *  du passé est inconnue, et le tour compte pour zéro plutôt que pour tout l'historique. */
export function partDuTour(total: Cumul, precedent: Cumul | null, sessionReprise: boolean): Cumul {
  if (!precedent) return sessionReprise ? CUMUL_NUL : total
  const modeles: Record<string, ConsommationModele> = {}
  for (const [modele, consommation] of Object.entries(total.modeles)) {
    const avant = precedent.modeles[modele] ?? { jetons: 0, coutUsd: 0 }
    const part = {
      jetons: difference(consommation.jetons, avant.jetons),
      coutUsd: difference(consommation.coutUsd, avant.coutUsd)
    }
    if (part.jetons > 0 || part.coutUsd > 0) modeles[modele] = part
  }
  return { coutUsd: difference(total.coutUsd, precedent.coutUsd), modeles }
}
