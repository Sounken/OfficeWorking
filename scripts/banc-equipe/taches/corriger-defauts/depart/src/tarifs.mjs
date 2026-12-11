// Tarifs en euros. Un tarif s'applique à partir de sa date `depuis`, jusqu'au suivant.

export const FORFAIT_JOURNALIER = 20

const CHAMBRE_PARTICULIERE = {
  chirurgie: [
    { depuis: '2026-01-01', prix: 65 },
    { depuis: '2026-07-01', prix: 72 }
  ],
  medecine: [
    { depuis: '2026-01-01', prix: 55 },
    { depuis: '2026-07-01', prix: 58.5 }
  ],
  maternite: [{ depuis: '2026-01-01', prix: 80 }]
}

export function servicesConnus() {
  return Object.keys(CHAMBRE_PARTICULIERE)
}

/** Le prix d'une nuit en chambre particulière dans `service`, à la date `date`. */
export function tarifChambreParticuliere(service, date) {
  if (!Object.hasOwn(CHAMBRE_PARTICULIERE, service)) {
    throw new RangeError(`Service inconnu : « ${service} ».`)
  }
  const enVigueur = CHAMBRE_PARTICULIERE[service].filter((tarif) => tarif.depuis <= date).at(-1)
  if (!enVigueur) {
    throw new RangeError(`Aucun tarif de chambre particulière en ${service} au ${date}.`)
  }
  return enVigueur.prix
}
