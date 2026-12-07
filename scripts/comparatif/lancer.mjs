// Lance le banc : chaque tâche avec chaque réglage, une séance après l'autre, jamais en
// parallèle, sans quoi l'écart de la fenêtre de 5 heures mêlerait plusieurs séances.
// Usage : voir LISEZMOI.md.

import { readFileSync } from 'node:fs'
import { basename } from 'node:path'
import { parseArgs } from 'node:util'
import { CHEMINS, REGLAGES, TACHES, dossierDeTache } from './banc.mjs'
import { jugerDossier, preparerDossier } from './dossier.mjs'
import { ecrirePage } from './page.mjs'
import { ecrireSeances, lireSeances, remplacerSeance } from './resultats.mjs'
import { mesurerSeance } from './seance.mjs'
import { nouvelleFenetreSimulee, simulerSeance } from './simulation.mjs'

const ETAPES_MAX_PAR_DEFAUT = 80
const MINUTES_MAX_PAR_DEFAUT = 30

function lireOptions() {
  const { values } = parseArgs({
    options: {
      taches: { type: 'string' },
      reglages: { type: 'string' },
      simulation: { type: 'boolean', default: false },
      refaire: { type: 'boolean', default: false },
      'etapes-max': { type: 'string', default: String(ETAPES_MAX_PAR_DEFAUT) },
      'minutes-max': { type: 'string', default: String(MINUTES_MAX_PAR_DEFAUT) }
    }
  })
  const etapesMax = Number(values['etapes-max'])
  const minutesMax = Number(values['minutes-max'])
  if (!Number.isInteger(etapesMax) || etapesMax <= 0) {
    throw new Error('--etapes-max attend un nombre entier positif.')
  }
  if (!Number.isFinite(minutesMax) || minutesMax <= 0) {
    throw new Error('--minutes-max attend un nombre de minutes positif.')
  }
  return {
    taches: choisir(TACHES, values.taches, 'Tâche inconnue'),
    reglages: choisir(REGLAGES, values.reglages, 'Réglage inconnu'),
    simulation: values.simulation,
    refaire: values.refaire,
    etapesMax,
    minutesMax
  }
}

function choisir(liste, demande, inconnu) {
  if (demande === undefined) return liste
  return demande.split(',').map((id) => {
    const trouve = liste.find((element) => element.id === id.trim())
    if (!trouve) {
      const connus = liste.map((element) => element.id).join(', ')
      throw new Error(`${inconnu} : « ${id} » (connus : ${connus}).`)
    }
    return trouve
  })
}

/** Les séances déjà enregistrées, sans jamais mêler du simulé et du réel. */
function seancesDeDepart(simulation) {
  const enregistrees = lireSeances()
  if (simulation) {
    if (enregistrees.some((seance) => !seance.simulation)) {
      throw new Error(
        `${CHEMINS.resultats} contient des résultats réels : la simulation ne les écrasera pas.`
      )
    }
    return []
  }
  const reelles = enregistrees.filter((seance) => !seance.simulation)
  if (reelles.length < enregistrees.length) console.log('Résultats simulés écartés.')
  return reelles
}

async function mener({ tache, reglage, options, fenetreSimulee }) {
  const dossier = preparerDossier(tache.id)
  console.log(`→ ${tache.titre} × ${reglage.libelle} ${reglage.effortEnClair} (${dossier})`)
  const mesure = options.simulation
    ? simulerSeance({ tache: tache.id, reglage, dossier, fenetre: fenetreSimulee })
    : await mesurerSeance({
        consigne: readFileSync(dossierDeTache(tache.id, 'consigne.md'), 'utf8'),
        dossier,
        reglage,
        etapesMax: options.etapesMax,
        minutesMax: options.minutesMax
      })
  return { dossier, mesure }
}

async function lancer() {
  const options = lireOptions()
  if (!options.simulation && process.env.ANTHROPIC_API_KEY) {
    throw new Error(
      'ANTHROPIC_API_KEY est définie : les séances seraient facturées à l’API et la fenêtre de 5 heures de l’abonnement ne bougerait pas.'
    )
  }
  let seances = seancesDeDepart(options.simulation)
  const fenetreSimulee = options.simulation ? nouvelleFenetreSimulee() : null
  const aMener = options.taches.flatMap((tache) =>
    options.reglages
      .filter(
        (reglage) =>
          options.refaire ||
          !seances.some((seance) => seance.tache === tache.id && seance.reglage === reglage.id)
      )
      .map((reglage) => ({ tache, reglage }))
  )
  console.log(
    `${aMener.length} séance(s) à mener${options.simulation ? ' en simulation' : ''}, l’une après l’autre.`
  )

  for (const { tache, reglage } of aMener) {
    const { dossier, mesure } = await mener({ tache, reglage, options, fenetreSimulee })
    if (mesure.issue === 'erreur') {
      // Une séance en erreur ne compare rien, et les suivantes échoueraient sans doute de même
      // (connexion, limite atteinte) : le banc s'arrête sans l'enregistrer.
      throw new Error(`La séance s’est arrêtée sur une erreur : ${mesure.erreur}`)
    }
    const tests = await jugerDossier(tache.id, dossier)
    const seance = {
      tache: tache.id,
      reglage: reglage.id,
      modele: reglage.modele,
      effort: reglage.effort,
      simulation: options.simulation,
      ...mesure,
      tests,
      // Le nom seul : le chemin complet du dossier temporaire porte le nom du compte Windows.
      dossierTemporaire: basename(dossier)
    }
    seances = remplacerSeance(seances, seance)
    ecrireSeances(seances)
    ecrirePage(seances)
    const jugement = 'total' in tests ? `${tests.reussis}/${tests.total} tests` : tests.erreur
    console.log(`  ${jugement}, ${Math.round(mesure.dureeMs / 1000)} s, ${mesure.issue}`)
  }
  ecrirePage(seances)
  console.log(`Page : ${CHEMINS.page}`)
}

lancer().catch((erreur) => {
  console.error(erreur instanceof Error ? erreur.message : erreur)
  process.exitCode = 1
})
