import { dureeDe } from './interventions.mjs'

const MINUTES_OUVERTES = 10 * 60
const POURCENT = 100

/** Taux d'occupation d'une salle sur une journée, en pourcentage à une décimale. */
export function tauxOccupation(programme, salle, date) {
  const minutes = programme
    .filter((intervention) => intervention.salle === salle && !intervention.annulee)
    .reduce((somme, intervention) => somme + dureeDe(intervention), 0)
  return Math.round((minutes / MINUTES_OUVERTES) * POURCENT * 10) / 10
}
