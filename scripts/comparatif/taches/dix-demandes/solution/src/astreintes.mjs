import { datesDu, jourDeLaSemaine } from './dates.mjs'

const SAMEDI = 5
const DIMANCHE = 6

/** Les gardes de la période : un jour de semaine seul, ou le samedi et le dimanche ensemble. */
function gardesDu(du, au) {
  const gardes = []
  for (const date of datesDu(du, au)) {
    const precedente = gardes.at(-1)
    const suitUnSamedi = precedente && jourDeLaSemaine(precedente.at(-1)) === SAMEDI
    if (jourDeLaSemaine(date) === DIMANCHE && suitUnSamedi) precedente.push(date)
    else gardes.push([date])
  }
  return gardes
}

/**
 * Le tour d'astreinte du `du` au `au` compris : `[{ date, anesthesiste }]`, un par jour. La
 * rotation suit la liste ; un absent passe son tour et la rotation reprend après celui qui a
 * pris la garde ; sans personne de disponible, `anesthesiste` vaut `null`.
 */
export function planifierAstreintes(anesthesistes, du, au, absences = {}) {
  if (anesthesistes.length === 0) throw new RangeError('La liste des anesthésistes est vide.')
  if (au < du) throw new RangeError(`La période se termine (${au}) avant de commencer (${du}).`)
  const estDisponible = (nom, dates) => dates.every((date) => !(absences[nom] ?? []).includes(date))

  const tour = []
  let rang = 0
  for (const garde of gardesDu(du, au)) {
    let titulaire = null
    for (let decalage = 0; decalage < anesthesistes.length; decalage++) {
      const candidat = (rang + decalage) % anesthesistes.length
      if (!estDisponible(anesthesistes[candidat], garde)) continue
      titulaire = anesthesistes[candidat]
      rang = (candidat + 1) % anesthesistes.length
      break
    }
    for (const date of garde) tour.push({ date, anesthesiste: titulaire })
  }
  return tour
}
