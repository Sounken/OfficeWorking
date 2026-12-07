// Lance le banc : chaque tâche avec chaque réglage, une séance après l'autre, jamais en
// parallèle, sans quoi l'écart de la fenêtre de 5 heures mêlerait plusieurs séances.
// Usage : voir LISEZMOI.md.

import { readFileSync } from 'node:fs'
import { basename, dirname, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { CHEMINS, REGLAGES, TACHES, dossierDeTache, sortiesDans } from './banc.mjs'
import { jugerDossier, preparerDossier } from './dossier.mjs'
import { controler } from './controles.mjs'
import { pageRecueillie, recueillirInterface } from './interface.mjs'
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
      'minutes-max': { type: 'string', default: String(MINUTES_MAX_PAR_DEFAUT) },
      sortie: { type: 'string' }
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
    minutesMax,
    sorties: values.sortie === undefined ? CHEMINS : sortiesDans(resolve(values.sortie))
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
function seancesDeDepart(simulation, cheminDesResultats) {
  const enregistrees = lireSeances(cheminDesResultats)
  if (simulation) {
    if (enregistrees.some((seance) => !seance.simulation)) {
      throw new Error(
        `${cheminDesResultats} contient des résultats réels : la simulation ne les écrasera pas.`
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

/** Ce que le dossier rendu vaut : les tests cachés, ou la page produite, sa capture et les
 *  contrôles joués dedans. */
async function juger(tache, reglage, dossier, sorties) {
  if (tache.jugement === 'tests') return { tests: await jugerDossier(tache.id, dossier) }
  const recueil = await recueillirInterface({
    dossier,
    reglageId: reglage.id,
    dossierInterface: sorties.interface,
    dossierPage: dirname(sorties.page)
  })
  const tests = recueil.erreur
    ? { erreur: recueil.erreur }
    : await controler(pageRecueillie(sorties.interface, reglage.id))
  return { tests, interface: recueil }
}

function jugementEnClair({ tests, interface: recueil }) {
  if (recueil === undefined) {
    return 'total' in tests ? `${tests.reussis}/${tests.total} tests` : tests.erreur
  }
  if (recueil.erreur) return recueil.erreur
  const controles = 'total' in tests ? `${tests.reussis}/${tests.total} contrôles` : tests.erreur
  return `${controles}, ${recueil.lignes} lignes, ${recueil.capture ? 'capturée' : recueil.erreurCapture}`
}

async function lancer() {
  const options = lireOptions()
  if (!options.simulation && process.env.ANTHROPIC_API_KEY) {
    throw new Error(
      'ANTHROPIC_API_KEY est définie : les séances seraient facturées à l’API et la fenêtre de 5 heures de l’abonnement ne bougerait pas.'
    )
  }
  const { sorties } = options
  let seances = seancesDeDepart(options.simulation, sorties.resultats)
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
    const jugement = await juger(tache, reglage, dossier, sorties)
    const seance = {
      tache: tache.id,
      reglage: reglage.id,
      modele: reglage.modele,
      effort: reglage.effort,
      simulation: options.simulation,
      ...mesure,
      ...jugement,
      // Le nom seul : le chemin complet du dossier temporaire porte le nom du compte Windows.
      dossierTemporaire: basename(dossier)
    }
    seances = remplacerSeance(seances, seance)
    ecrireSeances(seances, sorties.resultats)
    ecrirePage(seances, sorties.page, sorties.relecture)
    console.log(
      `  ${jugementEnClair(jugement)}, ${Math.round(mesure.dureeMs / 1000)} s, ${mesure.issue}`
    )
  }
  ecrirePage(seances, sorties.page, sorties.relecture)
  console.log(`Page : ${sorties.page}`)
}

lancer().catch((erreur) => {
  console.error(erreur instanceof Error ? erreur.message : erreur)
  process.exitCode = 1
})
