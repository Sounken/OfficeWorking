import { lireHeure } from './heures.mjs'
import { horairesDe } from './salles.mjs'

const POURCENT = 100

/**
 * Taux d'occupation d'une salle sur une journée : la part de ses heures d'ouverture pendant
 * laquelle elle est occupée, en pourcentage à une décimale. `null` quand elle est fermée.
 * Une minute occupée par deux interventions en conflit ne compte qu'une fois.
 */
export function tauxOccupation(programme, salle, date) {
  const horaires = horairesDe(salle, date)
  if (!horaires) return null
  const ouverture = lireHeure(horaires.ouverture)
  const fermeture = lireHeure(horaires.fermeture)
  const plages = programme
    .filter((intervention) => intervention.salle === salle && intervention.date === date && !intervention.annulee)
    .map((intervention) => ({
      debut: Math.max(lireHeure(intervention.debut), ouverture),
      fin: Math.min(lireHeure(intervention.fin), fermeture)
    }))
    .filter(({ debut, fin }) => fin > debut)
    .sort((a, b) => a.debut - b.debut)

  let minutesOccupees = 0
  let occupeeJusqua = ouverture
  for (const { debut, fin } of plages) {
    if (fin <= occupeeJusqua) continue
    minutesOccupees += fin - Math.max(debut, occupeeJusqua)
    occupeeJusqua = fin
  }
  return Math.round((minutesOccupees / (fermeture - ouverture)) * POURCENT * 10) / 10
}
