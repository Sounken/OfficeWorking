import { lireDate, nuitsEntre } from './dates.mjs'
import { servicesConnus } from './tarifs.mjs'

const MODES_DE_SORTIE = ['domicile', 'transfert', 'deces']

/** Refuse un séjour mal formé avant de le facturer : mieux vaut aucune facture qu'une fausse. */
export function verifierSejour(sejour) {
  lireDate(sejour.entree)
  lireDate(sejour.sortie)
  if (sejour.sortie < sejour.entree) {
    throw new RangeError(`Séjour ${sejour.id} : la sortie précède l'entrée.`)
  }
  if (!MODES_DE_SORTIE.includes(sejour.modeSortie)) {
    throw new RangeError(`Séjour ${sejour.id} : mode de sortie inconnu « ${sejour.modeSortie} ».`)
  }
  if (!servicesConnus().includes(sejour.service)) {
    throw new RangeError(`Séjour ${sejour.id} : service inconnu « ${sejour.service} ».`)
  }
  if (!Array.isArray(sejour.actes)) {
    throw new RangeError(`Séjour ${sejour.id} : la liste des actes manque.`)
  }
}

export function nuitsDuSejour(sejour) {
  return nuitsEntre(sejour.entree, sejour.sortie)
}

/** Jours soumis au forfait journalier (voir README). */
export function joursDeForfait(sejour) {
  const nuits = nuitsDuSejour(sejour)
  const jours = nuits + 1
  return sejour.modeSortie === 'transfert' && nuits > 0 ? jours - 1 : jours
}
