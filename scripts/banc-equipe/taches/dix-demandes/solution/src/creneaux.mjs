import { ecrireHeure, lireHeure } from './heures.mjs'
import { horairesDe } from './salles.mjs'

const BIONETTOYAGE = 15

/**
 * L'heure (HH:MM) à laquelle une intervention de `duree` minutes peut commencer au plus tôt dans
 * `salle` le jour `date`, en respectant les horaires et le bionettoyage ; `null` sans place.
 */
export function premierCreneauLibre(programme, salle, date, duree) {
  if (!Number.isInteger(duree) || duree <= 0) {
    throw new RangeError(`Durée impossible : ${duree} minutes.`)
  }
  const horaires = horairesDe(salle, date)
  if (!horaires) return null
  const occupations = programme
    .filter((intervention) => intervention.salle === salle && intervention.date === date && !intervention.annulee)
    .map((intervention) => ({ debut: lireHeure(intervention.debut), fin: lireHeure(intervention.fin) }))
    .sort((a, b) => a.debut - b.debut)

  let auPlusTot = lireHeure(horaires.ouverture)
  for (const { debut, fin } of occupations) {
    if (auPlusTot + duree + BIONETTOYAGE <= debut) break
    // Le maximum : une intervention contenue dans une autre ne libère pas la salle plus tôt.
    auPlusTot = Math.max(auPlusTot, fin + BIONETTOYAGE)
  }
  return auPlusTot + duree <= lireHeure(horaires.fermeture) ? ecrireHeure(auPlusTot) : null
}
