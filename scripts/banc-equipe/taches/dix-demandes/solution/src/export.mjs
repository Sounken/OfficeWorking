import { dateEnClair } from './dates.mjs'

const SEPARATEUR = ';'
const FIN_DE_LIGNE = '\r\n'
const COLONNES = ['Date', 'Salle', 'Début', 'Fin', 'Chirurgien', 'Intervention']
/** Premiers caractères qui font lire une cellule comme une formule par un tableur. */
const DEBUT_DE_FORMULE = /^[=+\-@\t\r]/
const A_ENTOURER = /[";\r\n]/

/**
 * Une valeur prête pour une cellule : une apostrophe devant ce qui serait pris pour une formule,
 * puis des guillemets autour de ce qui contient un séparateur, un guillemet ou un retour à la
 * ligne (les guillemets intérieurs doublés).
 */
function cellule(valeur) {
  const texte = DEBUT_DE_FORMULE.test(valeur) ? `'${valeur}` : valeur
  return A_ENTOURER.test(texte) ? `"${texte.replaceAll('"', '""')}"` : texte
}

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
    ]
      .map(cellule)
      .join(SEPARATEUR)
  )
  return [COLONNES.join(SEPARATEUR), ...lignes].join(FIN_DE_LIGNE) + FIN_DE_LIGNE
}
