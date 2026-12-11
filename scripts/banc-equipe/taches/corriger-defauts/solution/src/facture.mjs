import { datesEntre } from './dates.mjs'
import { joursDeForfait, verifierSejour } from './sejour.mjs'
import { FORFAIT_JOURNALIER, tarifChambreParticuliere } from './tarifs.mjs'

const CENTIMES = 100
const LIBELLE_FORFAIT = 'Forfait journalier'
const LIBELLE_CHAMBRE = 'Supplément chambre particulière'

function ligne(libelle, quantite, prixUnitaire) {
  return {
    libelle,
    quantite,
    prixUnitaire,
    montant: Math.round(quantite * prixUnitaire * CENTIMES) / CENTIMES
  }
}

function lignesDeForfait(sejour) {
  const jours = joursDeForfait(sejour)
  return jours > 0 ? [ligne(LIBELLE_FORFAIT, jours, FORFAIT_JOURNALIER)] : []
}

/** Une ligne par tarif rencontré, dans l'ordre des nuits. */
function lignesDeChambre(sejour) {
  if (!sejour.chambreParticuliere) return []
  const periodes = []
  for (const nuit of datesEntre(sejour.entree, sejour.sortie)) {
    const prix = tarifChambreParticuliere(sejour.service, nuit)
    const derniere = periodes.at(-1)
    if (derniere?.prix === prix) derniere.nuits += 1
    else periodes.push({ prix, nuits: 1 })
  }
  return periodes.map(({ prix, nuits }) => ligne(LIBELLE_CHAMBRE, nuits, prix))
}

/** La facture d'un séjour : ses lignes et son total, en euros. */
export function facturer(sejour) {
  verifierSejour(sejour)
  const lignes = [
    ...lignesDeForfait(sejour),
    ...lignesDeChambre(sejour),
    ...sejour.actes.map((acte) => ligne(acte.libelle, acte.quantite, acte.prixUnitaire))
  ]
  // Somme en centimes entiers : additionner des euros à virgule laisserait traîner des
  // fractions de centime dans le total.
  const totalEnCentimes = lignes.reduce(
    (somme, { montant }) => somme + Math.round(montant * CENTIMES),
    0
  )
  return {
    sejour: sejour.id,
    patient: sejour.patient,
    entree: sejour.entree,
    sortie: sejour.sortie,
    lignes,
    total: totalEnCentimes / CENTIMES
  }
}
