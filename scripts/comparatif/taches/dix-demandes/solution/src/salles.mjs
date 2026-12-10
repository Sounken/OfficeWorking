// Horaires d'ouverture des salles, du lundi au dimanche. `null` : salle fermée ce jour-là.

import { jourDeLaSemaine } from './dates.mjs'

const JOURNEE_LONGUE = { ouverture: '07:30', fermeture: '18:30' }
const JOURNEE_ORDINAIRE = { ouverture: '08:00', fermeture: '18:00' }
const MATINEE = { ouverture: '08:00', fermeture: '13:00' }
const SAMEDI_MATIN = { ouverture: '08:00', fermeture: '12:00' }
const ENDOSCOPIE = { ouverture: '08:00', fermeture: '16:00' }

const HORAIRES = {
  'Salle 1': [JOURNEE_LONGUE, JOURNEE_LONGUE, JOURNEE_LONGUE, JOURNEE_LONGUE, JOURNEE_LONGUE, SAMEDI_MATIN, null],
  'Salle 2': [JOURNEE_LONGUE, JOURNEE_LONGUE, JOURNEE_LONGUE, JOURNEE_LONGUE, JOURNEE_LONGUE, null, null],
  'Salle 3': [JOURNEE_ORDINAIRE, JOURNEE_ORDINAIRE, JOURNEE_ORDINAIRE, JOURNEE_ORDINAIRE, MATINEE, null, null],
  'Salle 10': [ENDOSCOPIE, ENDOSCOPIE, ENDOSCOPIE, ENDOSCOPIE, ENDOSCOPIE, null, null]
}

export function sallesConnues() {
  return Object.keys(HORAIRES)
}

/** `{ ouverture, fermeture }` (HH:MM) de `salle` le jour `date`, ou `null` si elle est fermée. */
export function horairesDe(salle, date) {
  if (!Object.hasOwn(HORAIRES, salle)) throw new RangeError(`Salle inconnue : « ${salle} ».`)
  return HORAIRES[salle][jourDeLaSemaine(date)]
}
