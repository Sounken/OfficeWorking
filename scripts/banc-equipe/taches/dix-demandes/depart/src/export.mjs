import { dateEnClair } from './dates.mjs'

const SEPARATEUR = ';'
const FIN_DE_LIGNE = '\r\n'
const COLONNES = ['Date', 'Salle', 'Début', 'Fin', 'Chirurgien', 'Intervention']

/** Le programme au format CSV qu'ouvre Excel en français : point-virgule, fins de ligne CRLF. */
export function exporterCsv(programme) {
  const lignes = programme.map((intervention) =>
    [
      dateEnClair(intervention.date),
      intervention.salle,
      intervention.debut,
      intervention.fin,
      intervention.chirurgien,
      intervention.libelle
    ].join(SEPARATEUR)
  )
  return [COLONNES.join(SEPARATEUR), ...lignes].join(FIN_DE_LIGNE) + FIN_DE_LIGNE
}
