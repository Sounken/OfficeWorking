import { dateEnClair } from './dates.mjs'

const ESPACE_INSECABLE = '\u00a0'
const LARGEUR_LIBELLE = 36

/** 1234.5 → « 1 234,50 € », écrit à la main pour ne pas dépendre de la version d'ICU. */
export function formaterEuros(montant) {
  const centimes = Math.round(Math.abs(montant) * 100)
  const euros = String(Math.floor(centimes / 100)).replace(
    /\B(?=(\d{3})+(?!\d))/g,
    ESPACE_INSECABLE
  )
  const signe = montant < 0 ? '-' : ''
  return `${signe}${euros},${String(centimes % 100).padStart(2, '0')}${ESPACE_INSECABLE}€`
}

export function formaterFacture(facture) {
  const entete = `Facture du séjour ${facture.sejour} — ${facture.patient} (du ${dateEnClair(facture.entree)} au ${dateEnClair(facture.sortie)})`
  const lignes = facture.lignes.map(
    ({ libelle, quantite, prixUnitaire, montant }) =>
      `  ${libelle.padEnd(LARGEUR_LIBELLE)} ${String(quantite).padStart(3)} × ${formaterEuros(prixUnitaire).padStart(10)} = ${formaterEuros(montant).padStart(11)}`
  )
  return [
    entete,
    ...lignes,
    `  ${'Total'.padEnd(LARGEUR_LIBELLE)} ${formaterEuros(facture.total).padStart(31)}`
  ].join('\n')
}

export function formaterOccupation(occupation, taux) {
  const nuits = occupation.map(({ nuit, lits }) => `  ${dateEnClair(nuit)} : ${lits} lit(s)`)
  return ['Occupation des lits', ...nuits, `  Taux moyen : ${taux ?? '—'} %`].join('\n')
}
