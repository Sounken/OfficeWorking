// Solution de référence du banc : elle prouve que les tests cachés sont tenables.
// Tout se calcule en minutes depuis minuit du jour demandé, ce qui rend les heures de la veille
// négatives et celles du lendemain supérieures à 1440 sans passer par un fuseau.

const JOURS = ['jeudi', 'vendredi', 'samedi', 'dimanche', 'lundi', 'mardi', 'mercredi']
const MINUTES_PAR_JOUR = 24 * 60
const MS_PAR_JOUR = MINUTES_PAR_JOUR * 60 * 1000

function minutesDeLHeure(heure) {
  const [heures, minutes] = heure.split(':').map(Number)
  return heures * 60 + minutes
}

function heureDesMinutes(total) {
  const heures = String(Math.floor(total / 60)).padStart(2, '0')
  return `${heures}:${String(total % 60).padStart(2, '0')}`
}

/** Jours écoulés depuis le 1er janvier 1970, un jeudi. */
function numeroDuJour(date) {
  const [annee, mois, jour] = date.split('-').map(Number)
  return Date.UTC(annee, mois - 1, jour) / MS_PAR_JOUR
}

function minutesDepuis(jourDeReference, instant) {
  const [date, heure] = instant.split('T')
  return (numeroDuJour(date) - jourDeReference) * MINUTES_PAR_JOUR + minutesDeLHeure(heure)
}

/** Réunit les intervalles qui se chevauchent ou se touchent. */
function fusionner(intervalles) {
  const tries = [...intervalles].sort((a, b) => a[0] - b[0])
  const fusionnes = []
  for (const [debut, fin] of tries) {
    const dernier = fusionnes.at(-1)
    if (dernier && debut <= dernier[1]) dernier[1] = Math.max(dernier[1], fin)
    else fusionnes.push([debut, fin])
  }
  return fusionnes
}

function soustraire(ouvertures, occupations) {
  const libres = []
  for (const [debut, fin] of ouvertures) {
    let curseur = debut
    for (const [debutOccupe, finOccupee] of occupations) {
      if (finOccupee <= curseur || debutOccupe >= fin) continue
      if (debutOccupe > curseur) libres.push([curseur, debutOccupe])
      curseur = Math.max(curseur, finOccupee)
    }
    if (curseur < fin) libres.push([curseur, fin])
  }
  return libres
}

export function creneauxLibres(salle, date, reservations, dureeMinimale) {
  for (const reservation of reservations) {
    if (minutesDepuis(0, reservation.fin) <= minutesDepuis(0, reservation.debut)) {
      throw new RangeError(
        `La réservation du ${reservation.debut} se termine avant d'avoir commencé.`
      )
    }
  }
  const fermetures = salle.fermetures ?? []
  if (fermetures.includes(date)) return []

  const jour = numeroDuJour(date)
  const plages = salle.horaires[JOURS[jour % 7]] ?? []
  const nettoyage = salle.nettoyageMinutes ?? 0
  const occupations = [
    ...reservations
      .filter((reservation) => !reservation.annulee)
      .map((reservation) => [
        minutesDepuis(jour, reservation.debut),
        minutesDepuis(jour, reservation.fin) + nettoyage
      ]),
    ...fermetures
      .filter((fermeture) => typeof fermeture === 'object' && fermeture.date === date)
      .map((fermeture) => [minutesDeLHeure(fermeture.debut), minutesDeLHeure(fermeture.fin)])
  ]
  const ouvertures = fusionner(
    plages.map((plage) => [minutesDeLHeure(plage.debut), minutesDeLHeure(plage.fin)])
  )
  return soustraire(ouvertures, fusionner(occupations))
    .filter(([debut, fin]) => fin - debut >= dureeMinimale)
    .map(([debut, fin]) => ({ debut: heureDesMinutes(debut), fin: heureDesMinutes(fin) }))
}
