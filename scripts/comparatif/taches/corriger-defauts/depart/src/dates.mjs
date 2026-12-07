// Dates des séjours : des jours, au format AAAA-MM-JJ, sans heure.

const MS_PAR_JOUR = 24 * 60 * 60 * 1000
const FORMAT_DATE = /^\d{4}-\d{2}-\d{2}$/

export function lireDate(texte) {
  if (typeof texte !== 'string' || !FORMAT_DATE.test(texte)) {
    throw new RangeError(`Date illisible : « ${texte} » (attendu AAAA-MM-JJ).`)
  }
  const [annee, mois, jour] = texte.split('-').map(Number)
  return new Date(annee, mois - 1, jour)
}

export function ecrireDate(date) {
  const mois = String(date.getMonth() + 1).padStart(2, '0')
  const jour = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${mois}-${jour}`
}

/** Nombre de nuits d'une date à une autre : 0 pour le même jour. */
export function nuitsEntre(debut, fin) {
  return Math.floor((lireDate(fin) - lireDate(debut)) / MS_PAR_JOUR)
}

/** La date qui suit `texte` de `nombre` jours. */
export function ajouterJours(texte, nombre) {
  const date = lireDate(texte)
  date.setDate(date.getDate() + nombre)
  return ecrireDate(date)
}

/** Les dates de `debut` inclus à `fin` exclu. */
export function datesEntre(debut, fin) {
  const dates = []
  for (let rang = 0; rang < nuitsEntre(debut, fin); rang++) dates.push(ajouterJours(debut, rang))
  return dates
}

/** 2026-03-07 → 07/03/2026 */
export function dateEnClair(texte) {
  const [annee, mois, jour] = texte.split('-')
  return `${jour}/${mois}/${annee}`
}
