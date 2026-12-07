// La « lecture » en pied de page : des constats calculés depuis les chiffres, sans plus.

import { REGLAGES, TACHES } from './banc.mjs'
import { cleDeSeance } from './fenetre.mjs'

const TOLERANCE = 1e-9

/** La part de fenêtre d'une séance : mesurée, sinon estimée, sinon `null`. */
export function fenetreDeSeance(part) {
  if (part?.mesure != null) return { points: part.mesure, estime: false }
  if (part?.estimation != null) return { points: part.estimation, estime: true }
  return null
}

function bilanDeSeance(seance, parts) {
  const tests = seance.tests && 'total' in seance.tests ? seance.tests : null
  return {
    reglage: seance.reglage,
    reussis: tests?.reussis ?? null,
    total: tests?.total ?? null,
    dureeMs: seance.dureeMs ?? null,
    coutUsd: seance.coutUsd ?? null,
    fenetre: fenetreDeSeance(parts.get(cleDeSeance(seance)))
  }
}

function somme(valeurs) {
  return valeurs.some((valeur) => valeur === null) ? null : valeurs.reduce((a, b) => a + b, 0)
}

/** Le bilan d'un réglage sur toutes les tâches, s'il les a toutes passées. */
function bilanDEnsemble(reglage, bilansParTache) {
  const bilans = bilansParTache.map((bilans) => bilans.find((bilan) => bilan.reglage === reglage))
  if (bilans.some((bilan) => bilan === undefined)) return null
  const fenetres = bilans.map((bilan) => bilan.fenetre)
  return {
    reglage,
    reussis: somme(bilans.map((bilan) => bilan.reussis)),
    total: somme(bilans.map((bilan) => bilan.total)),
    dureeMs: somme(bilans.map((bilan) => bilan.dureeMs)),
    coutUsd: somme(bilans.map((bilan) => bilan.coutUsd)),
    fenetre: fenetres.includes(null)
      ? null
      : {
          points: fenetres.reduce((total, fenetre) => total + fenetre.points, 0),
          estime: fenetres.some((fenetre) => fenetre.estime)
        }
  }
}

/** Les bilans qui atteignent la meilleure valeur, ex æquo compris ; `null` sans candidat. */
function meilleurs(bilans, valeur, sens) {
  const candidats = bilans
    .map((bilan) => ({ bilan, valeur: valeur(bilan) }))
    .filter((candidat) => candidat.valeur !== null)
  if (candidats.length === 0) return null
  const valeurs = candidats.map((candidat) => candidat.valeur)
  const cible = sens === 'plus' ? Math.max(...valeurs) : Math.min(...valeurs)
  const gagnants = candidats.filter((candidat) => Math.abs(candidat.valeur - cible) < TOLERANCE)
  return { valeur: cible, bilans: gagnants.map(({ bilan }) => bilan) }
}

/** Le coût se compare sur la fenêtre quand tous les bilans l'ont, sinon au tarif de l'API. */
function critereDeCout(bilans) {
  return bilans.every((bilan) => bilan.fenetre !== null) ? 'fenetre' : 'cout'
}

function coutSelon(critere) {
  return (bilan) => (critere === 'fenetre' ? bilan.fenetre.points : bilan.coutUsd)
}

function constater(bilans) {
  if (bilans.length === 0) return null
  const critere = critereDeCout(bilans)
  const cout = coutSelon(critere)
  return {
    critereDeCout: critere,
    meilleurResultat: meilleurs(
      bilans,
      (bilan) => (bilan.total ? bilan.reussis / bilan.total : null),
      'plus'
    ),
    plusRapide: meilleurs(bilans, (bilan) => bilan.dureeMs, 'moins'),
    moinsCouteux: meilleurs(bilans, cout, 'moins'),
    meilleurRapport: meilleurs(
      bilans,
      (bilan) => (bilan.reussis > 0 && cout(bilan) > 0 ? bilan.reussis / cout(bilan) : null),
      'plus'
    )
  }
}

/**
 * Constats par tâche, puis sur l'ensemble des tâches jugées par des tests, pour les réglages
 * qui les ont toutes : des tests réussis s'additionnent entre eux, pas avec autre chose.
 */
export function lireResultats(seances, parts) {
  const bilansParTache = TACHES.map((tache) =>
    seances
      .filter((seance) => seance.tache === tache.id)
      .map((seance) => bilanDeSeance(seance, parts))
  )
  const bilansDesTests = bilansParTache.filter((_bilans, rang) => TACHES[rang].jugement === 'tests')
  const ensemble = REGLAGES.map(({ id }) => bilanDEnsemble(id, bilansDesTests)).filter(
    (bilan) => bilan !== null
  )
  return {
    parTache: Object.fromEntries(
      TACHES.map((tache, rang) => [tache.id, constater(bilansParTache[rang])])
    ),
    ensemble: constater(ensemble)
  }
}
