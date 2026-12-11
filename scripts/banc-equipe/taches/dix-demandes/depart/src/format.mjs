import { dateEnClair } from './dates.mjs'
import { dureeDe } from './interventions.mjs'

/** Une durée en minutes, telle qu'on la lit sur le programme. */
export function dureeEnClair(minutes) {
  return `${Math.floor(minutes / 60)} h ${minutes % 60}`
}

export function formaterProgramme(programme, date) {
  const lignes = programme.map(
    (intervention) =>
      `  ${intervention.debut}–${intervention.fin}  ${intervention.salle.padEnd(9)} ${intervention.libelle} (${intervention.chirurgien}, ${dureeEnClair(dureeDe(intervention))})`
  )
  return [`Programme du bloc du ${dateEnClair(date)}`, ...lignes].join('\n')
}
