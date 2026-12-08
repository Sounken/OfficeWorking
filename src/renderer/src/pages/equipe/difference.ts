import type { LigneDifference } from '@shared/contrat'

/** Ce que la liste des mises à jour affiche d'une différence : les lignes changées avec un peu
 *  de contexte autour, et les longues suites de lignes identiques repliées en une mention. */
export type MorceauDifference =
  { type: 'ligne'; ligne: LigneDifference } | { type: 'replie'; nombre: number }

/** Lignes identiques gardées de part et d'autre d'un changement. */
export const LIGNES_DE_CONTEXTE = 2

export function regrouperDifference(
  difference: LigneDifference[],
  contexte = LIGNES_DE_CONTEXTE
): MorceauDifference[] {
  const changees = difference
    .map((ligne, rang) => (ligne.type === 'egale' ? -1 : rang))
    .filter((rang) => rang >= 0)
  const garder = difference.map((_, rang) =>
    changees.some((changee) => Math.abs(changee - rang) <= contexte)
  )

  const morceaux: MorceauDifference[] = []
  let rang = 0
  while (rang < difference.length) {
    if (garder[rang]) {
      morceaux.push({ type: 'ligne', ligne: difference[rang] })
      rang++
      continue
    }
    let fin = rang
    while (fin < difference.length && !garder[fin]) fin++
    // Replier une seule ligne prendrait autant de place que la montrer.
    if (fin - rang === 1) morceaux.push({ type: 'ligne', ligne: difference[rang] })
    else morceaux.push({ type: 'replie', nombre: fin - rang })
    rang = fin
  }
  return morceaux
}

/** Nombre de lignes ajoutées et retirées, pour le résumé d'une mise à jour. */
export function compterChangements(difference: LigneDifference[]): {
  ajoutees: number
  retirees: number
} {
  return {
    ajoutees: difference.filter((ligne) => ligne.type === 'ajoutee').length,
    retirees: difference.filter((ligne) => ligne.type === 'retiree').length
  }
}
