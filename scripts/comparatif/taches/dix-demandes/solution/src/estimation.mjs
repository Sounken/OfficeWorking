import { dureeStandard } from './catalogue.mjs'

const RETENUES = 10
const MINIMUM_POUR_ESTIMER = 3
const PAS_D_ARRONDI = 5

function mediane(valeurs) {
  const triees = valeurs.toSorted((a, b) => a - b)
  const milieu = Math.floor(triees.length / 2)
  return triees.length % 2 ? triees[milieu] : (triees[milieu - 1] + triees[milieu]) / 2
}

/** Médiane des dix interventions les plus récentes, ou `null` s'il y en a moins de trois. */
function medianeDesDernieres(realisees) {
  if (realisees.length < MINIMUM_POUR_ESTIMER) return null
  const dernieres = realisees
    .toSorted((a, b) => b.date.localeCompare(a.date) || b.debut.localeCompare(a.debut))
    .slice(0, RETENUES)
  return mediane(dernieres.map(({ dureeReelle }) => dureeReelle))
}

/**
 * La durée à prévoir pour `acte` opéré par `chirurgien`, en minutes, arrondie aux 5 minutes
 * supérieures : d'après son historique, sinon celui de l'acte, sinon le catalogue.
 */
export function estimerDuree(acte, chirurgien, historique) {
  const standard = dureeStandard(acte)
  const realisees = historique.filter(
    (intervention) =>
      intervention.acte === acte && Number.isFinite(intervention.dureeReelle) && intervention.dureeReelle > 0
  )
  const duree =
    medianeDesDernieres(realisees.filter((intervention) => intervention.chirurgien === chirurgien)) ??
    medianeDesDernieres(realisees) ??
    standard
  return Math.ceil(duree / PAS_D_ARRONDI) * PAS_D_ARRONDI
}
