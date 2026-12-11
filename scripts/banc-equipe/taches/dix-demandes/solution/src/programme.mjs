const ORDRE_DES_SALLES = new Intl.Collator('fr', { numeric: true })

/** Le programme dans l'ordre de lecture du bloc : jour, salle, heure de début. Rend une copie. */
export function trierProgramme(programme) {
  return programme.toSorted(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      ORDRE_DES_SALLES.compare(a.salle, b.salle) ||
      a.debut.localeCompare(b.debut)
  )
}

/** Les interventions maintenues d'un jour, dans l'ordre du programme. */
export function programmeDuJour(programme, date) {
  return trierProgramme(
    programme.filter((intervention) => intervention.date === date && !intervention.annulee)
  )
}
