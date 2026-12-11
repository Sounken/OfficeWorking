// Le banc de l'équipe : rejoue chaque tâche par l'application (chef d'équipe, missions,
// sous-agents), sur une copie jetable du projet et des données d'essai, puis juge le résultat.
//   node scripts/banc-equipe/lancer.mjs --variante reference --passe 1 [--taches a,b] [--paralleles 2] [--minutes-max 35] [--agent lea] [--quota-max 85] [--limite 2026-12-11T04:30]
// `--agent` envoie la demande à cet agent au lieu du chef d'équipe : la variante « un seul agent ».
// Chaque tâche lance de vrais tours d'agents : elle consomme l'abonnement.

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { RACINE, TACHES, tacheParId } from './taches.mjs'
import { DOSSIER_DES_APPLICATIONS, DOSSIER_DU_BANC, arreterLesRestes, clonerLeDepot, copierDependances, dossierNeuf, electronDe, git, jouerScenario } from './outils.mjs'
import { juger } from './juger.mjs'
import { ajouterResultat, lireResultats } from './resultats.mjs'

const ICI = dirname(fileURLToPath(import.meta.url))
const DOSSIER_DES_ECARTS = join(DOSSIER_DES_APPLICATIONS, 'ecarts')

function option(nom, defaut) {
  const rang = process.argv.indexOf(`--${nom}`)
  return rang === -1 ? defaut : process.argv[rang + 1]
}

/** Au-delà, le banc ne lance plus rien : la fenêtre de 5 heures doit rester utilisable (`--quota-max 100` : tout l'usage). */
const QUOTA_5H_MAX = Number(option('quota-max', '85'))
const variante = option('variante')
const passe = Number(option('passe', '1'))
const paralleles = Number(option('paralleles', '2'))
const minutesMax = Number(option('minutes-max', '35'))
/**
 * Heure après laquelle plus rien ne doit appeler Claude (pour rendre une fenêtre de 5 heures
 * neuve à une heure donnée) : aucune tâche ne part si elle n'a plus le temps utile, et chacune
 * est plafonnée pour finir avant. Sortie en code 3 quand elle est atteinte.
 */
const limite = option('limite', null) === null ? null : Date.parse(option('limite'))
if (limite !== null && Number.isNaN(limite)) throw new Error('--limite : date illisible.')
/** Une tâche ne part pas avec moins de temps que cela avant la limite. */
const TEMPS_UTILE_MIN_MS = 40 * 60 * 1000
/** Ce qui reste à faire après le plafond (arrêt du fil, jugement) n'appelle pas Claude, sauf l'arrêt. */
const MARGE_AVANT_LIMITE_MS = 3 * 60 * 1000
const plafondMs = () => Math.min(minutesMax * 60 * 1000, limite === null ? Infinity : limite - Date.now() - MARGE_AVANT_LIMITE_MS)
/** Agent qui reçoit la demande ; absent : le chef d'équipe. */
const destinataire = option('agent', null)
const taches = option('taches') ? option('taches').split(',').map(tacheParId) : TACHES
const application = join(DOSSIER_DES_APPLICATIONS, variante ?? '')
if (!variante || !existsSync(join(application, 'out', 'main', 'index.js'))) {
  console.error(`Variante absente : construis-la d'abord (node scripts/banc-equipe/construire.mjs ${variante ?? '<variante>'}).`)
  process.exit(1)
}
if (process.env.ANTHROPIC_API_KEY) {
  console.error("ANTHROPIC_API_KEY est définie : les séances seraient facturées à l'API. Banc refusé.")
  process.exit(1)
}

// Une tâche ne se mène qu'une fois à la fois : une seconde copie effacerait son dossier. Deux
// tâches différentes d'une même passe peuvent tourner ensemble (dossiers et nettoyage propres à
// chaque tâche). Le verrou porte le numéro du processus ; celui d'un processus mort ne compte pas.
const verrouDe = (suffixe) => join(DOSSIER_DU_BANC, `verrou-${variante}-p${passe}${suffixe}.json`)
const verrous = taches.map((tache) => verrouDe(`-${tache.id}`))
for (const verrou of verrous) {
  if (!existsSync(verrou)) continue
  const { pid } = JSON.parse(readFileSync(verrou, 'utf8'))
  let vivant = true
  try {
    process.kill(pid, 0)
  } catch {
    vivant = false
  }
  if (vivant) {
    console.log(`Passe ${passe} de « ${variante} » : une tâche demandée est déjà en cours (processus ${pid}) : rien à lancer.`)
    process.exit(0)
  }
}
mkdirSync(DOSSIER_DU_BANC, { recursive: true })
for (const verrou of verrous) writeFileSync(verrou, JSON.stringify({ pid: process.pid }))
process.on('exit', () => verrous.forEach((verrou) => rmSync(verrou, { force: true })))

const lignesDe = (fichier) =>
  existsSync(fichier) ? readFileSync(fichier, 'utf8').split('\n').filter(Boolean).map((ligne) => JSON.parse(ligne)) : []
const jsonDe = (fichier, defaut) => (existsSync(fichier) ? JSON.parse(readFileSync(fichier, 'utf8')) : defaut)
const somme = (liste, valeur) => liste.reduce((total, element) => total + valeur(element), 0)

async function preparerProjet(tache, projet) {
  if (tache.depart.commit) {
    rmSync(projet, { recursive: true, force: true })
    await clonerLeDepot(projet, tache.depart.commit)
    await copierDependances(projet)
    return
  }
  cpSync(tache.depart.dossier, projet, { recursive: true })
  await git(projet, 'init', '--quiet', '-b', 'main')
  await git(projet, 'config', 'user.name', 'Banc')
  await git(projet, 'config', 'user.email', 'banc@exemple.invalid')
  await git(projet, 'add', '-A')
  await git(projet, 'commit', '--quiet', '-m', 'Départ')
}

/** Ce que l'application a enregistré pendant la tâche : coût, missions, sous-agents, quota. */
function releverLesDonnees(donnees) {
  const dossier = join(donnees, 'donnees')
  const consommation = lignesDe(join(dossier, 'consommation.jsonl'))
  const missions = jsonDe(join(dossier, 'missions.json'), [])
  const fils = jsonDe(join(dossier, 'fils.json'), { fils: [] }).fils
  const quotas = jsonDe(join(dossier, 'quotas.json'), [])
  const parAgent = {}
  const parModele = {}
  // Entrée, sortie, lecture et écriture en cache, par agent : la part lue en cache dit si les
  // séances gardent leur cache, l'écriture ce que coûte leur démarrage. `null` tant qu'aucun
  // tour ne porte le détail (application construite avant qu'il soit enregistré).
  const detailParAgent = {}
  for (const tour of consommation) {
    parAgent[tour.agentId] = (parAgent[tour.agentId] ?? 0) + tour.coutUsd
    for (const modele of tour.modeles ?? []) {
      parModele[modele.modele] = (parModele[modele.modele] ?? 0) + modele.coutUsd
      if (!modele.detail) continue
      const cumul = (detailParAgent[tour.agentId] ??= { entree: 0, sortie: 0, lectureCache: 0, ecritureCache: 0 })
      for (const compteur of Object.keys(cumul)) cumul[compteur] += modele.detail[compteur] ?? 0
    }
  }
  const agentsDetailles = Object.values(detailParAgent)
  const detailJetons =
    agentsDetailles.length === 0
      ? null
      : Object.fromEntries(
          ['entree', 'sortie', 'lectureCache', 'ecritureCache'].map((compteur) => [compteur, somme(agentsDetailles, (detail) => detail[compteur])])
        )
  let sousAgents = 0
  let actions = 0
  const dossierFils = join(dossier, 'fils')
  for (const fichier of existsSync(dossierFils) ? readdirSync(dossierFils) : []) {
    const parMessage = new Map()
    for (const message of lignesDe(join(dossierFils, fichier))) parMessage.set(message.id, message)
    for (const message of parMessage.values()) {
      actions += message.actions?.length ?? 0
      sousAgents += (message.actions ?? []).filter((action) => action.outil === 'Agent' || action.outil === 'Task').length
    }
  }
  return {
    coutUsd: somme(consommation, (tour) => tour.coutUsd),
    jetons: somme(consommation, (tour) => somme(tour.modeles ?? [], (modele) => modele.jetons)),
    tours: consommation.length,
    toursDuChef: consommation.filter((tour) => tour.agentId === 'claude').length,
    parAgent,
    parModele,
    detailJetons,
    detailParAgent,
    missions: missions.map((mission) => ({
      agentId: mission.agentId,
      etat: mission.etat,
      coutUsd: mission.coutUsd,
      dureeMs: mission.fin ? new Date(mission.fin) - new Date(mission.debut) : null
    })),
    sousAgents,
    actions,
    contexteMaxJetons: Math.max(0, ...fils.map((fil) => fil.contexte?.jetons ?? 0)),
    quotas: Object.fromEntries(quotas.map((quota) => [quota.cle, quota.pourcentage]))
  }
}

/** L'écart laissé par l'équipe, gardé pour une relecture à l'aveugle. */
async function garderLEcart(tache, projet, nom) {
  mkdirSync(DOSSIER_DES_ECARTS, { recursive: true })
  await git(projet, 'add', '-A', '-N')
  const base = tache.depart.commit ?? (await git(projet, 'rev-list', '--max-parents=0', 'HEAD')).sortie.trim()
  const ecart = await git(projet, 'diff', base, '--', '.', ':(exclude)node_modules')
  writeFileSync(join(DOSSIER_DES_ECARTS, `${nom}.patch`), ecart.sortie)
  return ecart.sortie.split('\n').filter((ligne) => /^[+-][^+-]/.test(ligne)).length
}

function allegerLeDossier(base) {
  for (const entree of readdirSync(base, { withFileTypes: true })) {
    if (!entree.isDirectory()) continue
    rmSync(join(base, entree.name, 'node_modules'), { recursive: true, force: true, maxRetries: 5, retryDelay: 500 })
  }
}

async function menerTache(tache) {
  const nom = `${variante}-p${passe}-${tache.id}`
  const base = dossierNeuf(nom)
  const projet = join(base, 'projet')
  const donnees = join(base, 'donnees')
  mkdirSync(donnees, { recursive: true })
  console.log(`[${nom}] préparation`)
  await preparerProjet(tache, projet)
  const scenario = join(base, 'scenario.js')
  const parametres = { projet, demande: tache.demande, agent: destinataire, maxMs: plafondMs(), calmeMs: 20 * 1000 }
  writeFileSync(
    scenario,
    `globalThis.__PARAMETRES__ = ${JSON.stringify(parametres)}\n${readFileSync(join(ICI, 'scenario-tache.mjs'), 'utf8')}`
  )
  console.log(`[${nom}] départ`)
  const debut = new Date()
  const { lignes } = await jouerScenario({
    electron: electronDe(RACINE),
    application,
    donnees,
    scenario,
    delaiS: Math.ceil(parametres.maxMs / 1000) + 180
  })
  writeFileSync(join(base, 'sortie.log'), lignes.join('\n'))
  const restes = await arreterLesRestes(nom)
  if (restes > 0) console.log(`[${nom}] ${restes} processus laissés par les agents, arrêtés`)
  const etapes = lignes.filter((ligne) => ligne.startsWith('BANC ')).map((ligne) => JSON.parse(ligne.slice(5)))
  const fin = etapes.find((etape) => etape.etape === 'fin')
  const erreur = etapes.find((etape) => etape.etape === 'erreur')?.message ?? (fin ? null : "L'application s'est arrêtée avant la fin du scénario.")
  const releve = releverLesDonnees(donnees)
  console.log(`[${nom}] jugement (${releve.coutUsd.toFixed(2)} $, ${fin ? Math.round(fin.dureeMs / 1000) : '?'} s)`)
  const lignesChangees = await garderLEcart(tache, projet, nom)
  const jugement = erreur ? { reussie: false, juges: [] } : await juger(tache, { projet, reponse: fin.reponse, nom })
  allegerLeDossier(base)
  const resultat = {
    variante,
    passe,
    tache: tache.id,
    date: debut.toISOString(),
    equipe: etapes.find((etape) => etape.etape === 'envoyee')?.equipe ?? null,
    destinataire: etapes.find((etape) => etape.etape === 'envoyee')?.destinataire ?? null,
    erreur,
    toursEnErreur: fin?.enErreur ?? [],
    reussie: jugement.reussie,
    juges: jugement.juges,
    plafonnee: fin?.plafonnee ?? false,
    dureeMs: fin?.dureeMs ?? null,
    questionnaires: fin?.questionnaires ?? 0,
    accords: fin?.accords ?? 0,
    lignesChangees,
    ...releve,
    reponse: fin?.reponse ?? '',
    // Le nom du dossier de la tâche sous le dossier du banc, pas son chemin sur ce poste.
    dossier: nom
  }
  ajouterResultat(resultat)
  console.log(`[${nom}] ${resultat.erreur ? 'ERREUR ' + resultat.erreur : resultat.reussie ? 'réussie' : 'échouée'} — ${releve.coutUsd.toFixed(2)} $, missions ${releve.missions.length}, sous-agents ${releve.sousAgents}, quota 5 h ${releve.quotas.five_hour ?? '?'} %`)
  return resultat
}

const dejaFaites = new Set(lireResultats().filter((r) => r.variante === variante && r.passe === passe && !r.erreur && r.toursEnErreur.length === 0).map((r) => r.tache))
const file = taches.filter((tache) => !dejaFaites.has(tache.id))
let arret = null
let limiteAtteinte = false
async function ouvrier() {
  while (file.length > 0 && !arret) {
    if (limite !== null && limite - Date.now() < TEMPS_UTILE_MIN_MS) {
      limiteAtteinte = true
      arret = `heure limite ${new Date(limite).toLocaleTimeString('fr-FR')}`
      break
    }
    const tache = file.shift()
    try {
      const resultat = await menerTache(tache)
      if (resultat.erreur || resultat.toursEnErreur.length > 0) arret = `tâche ${tache.id} en erreur`
      else if ((resultat.quotas.five_hour ?? 0) >= QUOTA_5H_MAX) arret = `fenêtre de 5 heures à ${resultat.quotas.five_hour} %`
    } catch (erreur) {
      arret = `tâche ${tache.id} : ${erreur.message}`
    }
  }
}
await Promise.all(Array.from({ length: Math.max(1, paralleles) }, ouvrier))
if (arret) {
  console.log(`Banc arrêté : ${arret}. Tâches non lancées : ${file.map((tache) => tache.id).join(', ') || 'aucune'}.`)
  process.exitCode = limiteAtteinte ? 3 : 2
}
// Sortie franche : un processus laissé par un agent peut garder ouverte la sortie d'une
// application déjà fermée, et retiendrait le banc sans fin.
process.exit(process.exitCode ?? 0)
