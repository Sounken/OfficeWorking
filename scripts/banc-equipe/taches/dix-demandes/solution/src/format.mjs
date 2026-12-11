import { dateEnClair } from './dates.mjs'
import { dureeDe } from './interventions.mjs'

const MINUTES_PAR_HEURE = 60

/** Une durée en minutes, telle qu'on la lit sur le programme : « 45 min », « 2 h », « 1 h 05 ». */
export function dureeEnClair(minutes) {
  if (!Number.isInteger(minutes) || minutes < 0) {
    throw new RangeError(`Durée impossible : ${minutes} minutes.`)
  }
  const heures = Math.floor(minutes / MINUTES_PAR_HEURE)
  const reste = minutes % MINUTES_PAR_HEURE
  if (heures === 0) return `${reste} min`
  if (reste === 0) return `${heures} h`
  return `${heures} h ${String(reste).padStart(2, '0')}`
}

export function formaterProgramme(programme, date) {
  const lignes = programme.map(
    (intervention) =>
      `  ${intervention.debut}–${intervention.fin}  ${intervention.salle.padEnd(9)} ${intervention.libelle} (${intervention.chirurgien}, ${dureeEnClair(dureeDe(intervention))})`
  )
  return [`Programme du bloc du ${dateEnClair(date)}`, ...lignes].join('\n')
}
