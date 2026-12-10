/** Le programme dans l'ordre de lecture du bloc. */
export function trierProgramme(programme) {
  return programme.sort((a, b) => a.salle.localeCompare(b.salle) || a.debut.localeCompare(b.debut))
}

/** Les interventions maintenues d'un jour, dans l'ordre du programme. */
export function programmeDuJour(programme, date) {
  return trierProgramme(
    programme.filter((intervention) => intervention.date === date && !intervention.annulee)
  )
}
