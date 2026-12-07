import { datesEntre } from './dates.mjs'

const POURCENT = 100

/** Lits occupés chaque nuit, de `du` inclus à `au` exclu. */
export function occupationParNuit(sejours, du, au) {
  const lits = new Map(datesEntre(du, au).map((nuit) => [nuit, 0]))
  for (const sejour of sejours) {
    for (const nuit of datesEntre(sejour.entree, sejour.sortie)) {
      if (lits.has(nuit)) lits.set(nuit, lits.get(nuit) + 1)
    }
  }
  return [...lits].map(([nuit, nombre]) => ({ nuit, lits: nombre }))
}

/** Taux d'occupation moyen de la période, en pourcentage à une décimale. */
export function tauxOccupation(occupation, capacite) {
  if (occupation.length === 0) return null
  if (capacite <= 0) throw new RangeError('La capacité du service doit être positive.')
  const litsNuits = occupation.reduce((somme, { lits }) => somme + lits, 0)
  return Math.round((litsNuits / (occupation.length * capacite)) * POURCENT * 10) / 10
}
