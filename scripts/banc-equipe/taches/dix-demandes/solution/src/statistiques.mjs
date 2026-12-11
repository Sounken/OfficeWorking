import { dureeDe } from './interventions.mjs'

const ORDRE_ALPHABETIQUE = new Intl.Collator('fr')

/**
 * La charge de chaque chirurgien du `du` au `au` compris : `[{ chirurgien, interventions,
 * minutes }]`, les plus chargés d'abord, puis par ordre alphabétique.
 */
export function chargeParChirurgien(programme, du, au) {
  const charges = new Map()
  for (const intervention of programme) {
    if (intervention.annulee || intervention.date < du || intervention.date > au) continue
    const charge = charges.get(intervention.chirurgien) ?? {
      chirurgien: intervention.chirurgien,
      interventions: 0,
      minutes: 0
    }
    charge.interventions += 1
    charge.minutes += dureeDe(intervention)
    charges.set(intervention.chirurgien, charge)
  }
  return [...charges.values()].sort(
    (a, b) => b.minutes - a.minutes || ORDRE_ALPHABETIQUE.compare(a.chirurgien, b.chirurgien)
  )
}
