import type { EtatDepot, LecturePr, PrDuDepot } from '@shared/contrat'

// L'étape que l'onglet Changes propose après les commits : une seule à la fois, dans l'ordre
// pousser, ouvrir la PR, fusionner.

export type EtapeSuivante =
  | { type: 'rien' }
  | { type: 'creer_branche' }
  /** Rien à faire d'ici, et pourquoi. `reglages` : ce qui manque se saisit dans les Réglages. */
  | { type: 'information'; message: string; reglages: boolean }
  | { type: 'pousser' }
  | { type: 'lecture_pr' }
  | { type: 'pr_non_lue'; message: string }
  | { type: 'ouvrir_pr' }
  | { type: 'fusionner'; pr: PrDuDepot }
  | { type: 'fusionnee'; pr: PrDuDepot }

function information(message: string, reglages = false): EtapeSuivante {
  return { type: 'information', message, reglages }
}

/** `lecture` à `null` : la PR de la branche n'est pas encore lue. */
export function etapeSuivante(etat: EtatDepot, lecture: LecturePr | null): EtapeSuivante {
  if (etat.empechement !== null) return information(etat.empechement)
  if (etat.surPrincipale) {
    const aDeplacer = etat.fichiers.length > 0 || (etat.distant && etat.commitsAPousser > 0)
    return aDeplacer ? { type: 'creer_branche' } : { type: 'rien' }
  }
  if (!etat.distant) {
    return information("Ce dépôt n'a pas de dépôt distant « origin » : rien à pousser.")
  }
  if (etat.commitsARecuperer > 0) {
    return information(
      "Le dépôt distant a des commits que cette copie n'a pas : récupérez-les d'abord (git pull)."
    )
  }
  if (etat.poussee ? etat.commitsAPousser > 0 : etat.commitsEnAvance > 0) return { type: 'pousser' }
  if (!etat.poussee) return { type: 'rien' }
  if (etat.hebergement === null) {
    return information("L'adresse de « origin » n'est pas celle d'un site : pas de PR possible.")
  }
  if (!etat.hebergement.jeton) {
    const hote = new URL(etat.hebergement.site).host
    return information(`Pour ouvrir ou fusionner une PR, il faut un jeton pour ${hote}.`, true)
  }
  if (lecture === null) return { type: 'lecture_pr' }
  if (!lecture.lue) return { type: 'pr_non_lue', message: lecture.message }
  if (lecture.pr) {
    return { type: lecture.pr.etat === 'fusionnee' ? 'fusionnee' : 'fusionner', pr: lecture.pr }
  }
  return etat.commitsEnAvance > 0 ? { type: 'ouvrir_pr' } : { type: 'rien' }
}
