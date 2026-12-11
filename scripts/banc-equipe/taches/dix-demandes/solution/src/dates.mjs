// Dates du programme : des jours au format AAAA-MM-JJ, sans heure ni fuseau.

const FORMAT_DATE = /^\d{4}-\d{2}-\d{2}$/
const MS_PAR_JOUR = 24 * 60 * 60 * 1000

/** La date à minuit en temps universel : les calculs de jours ne passent pas par l'heure d'été. */
export function lireDate(texte) {
  if (typeof texte !== 'string' || !FORMAT_DATE.test(texte)) {
    throw new RangeError(`Date illisible : « ${texte} » (attendu AAAA-MM-JJ).`)
  }
  const [annee, mois, jour] = texte.split('-').map(Number)
  const date = new Date(Date.UTC(annee, mois - 1, jour))
  if (date.getUTCMonth() !== mois - 1 || date.getUTCDate() !== jour) {
    throw new RangeError(`Date impossible : « ${texte} ».`)
  }
  return date
}

export function ecrireDate(date) {
  return date.toISOString().slice(0, 10)
}

/** La date qui suit `texte` de `nombre` jours (négatif pour reculer). */
export function ajouterJours(texte, nombre) {
  return ecrireDate(new Date(lireDate(texte).getTime() + nombre * MS_PAR_JOUR))
}

/** 0 pour le lundi, 6 pour le dimanche. */
export function jourDeLaSemaine(texte) {
  return (lireDate(texte).getUTCDay() + 6) % 7
}

/** Les dates de `du` à `au`, toutes deux comprises. */
export function datesDu(du, au) {
  const dates = []
  for (let date = du; date <= au; date = ajouterJours(date, 1)) dates.push(date)
  return dates
}

/** 2026-03-07 → 07/03/2026 */
export function dateEnClair(texte) {
  const [annee, mois, jour] = texte.split('-')
  return `${jour}/${mois}/${annee}`
}

/**
 * Le numéro de semaine ISO 8601 de `texte` et l'année à laquelle cette semaine appartient : la
 * semaine 1 est celle qui contient le premier jeudi de janvier.
 */
export function semaineIso(texte) {
  const jeudiDeLaSemaine = ajouterJours(texte, 3 - jourDeLaSemaine(texte))
  const annee = Number(jeudiDeLaSemaine.slice(0, 4))
  const rangDuJeudi = (lireDate(jeudiDeLaSemaine) - lireDate(`${annee}-01-01`)) / MS_PAR_JOUR
  return { annee, semaine: Math.floor(rangDuJeudi / 7) + 1 }
}
