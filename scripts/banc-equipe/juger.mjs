// Les juges : ce qui dit, sans personne, si une tâche est réussie. Un juge qui ne peut pas se
// dérouler rend un échec, jamais un succès par défaut.

import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { basename, dirname, extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { jugerDossier } from '../comparatif/dossier.mjs'
import {
  DOSSIER_DES_APPLICATIONS,
  dossierNeuf,
  electronDe,
  git,
  jouerScenario,
  lancer,
  npx
} from './outils.mjs'
import { RACINE } from './taches.mjs'

const ICI = dirname(fileURLToPath(import.meta.url))
const fin = (sortie) => sortie.trim().split(/\r?\n/).slice(-12).join('\n')
const DELAI_PAR_TEST_MS = 30_000

async function jugerReponse(juge, contexte) {
  const reponse = contexte.reponse ?? ''
  const manquants = juge.motifs.filter((motif) => !new RegExp(motif, 'i').test(reponse))
  return {
    ok: reponse.length > 0 && manquants.length === 0,
    detail: reponse.length === 0 ? 'Aucune réponse du chef.' : manquants.length ? `Absent de la réponse : ${manquants.join(' ; ')}` : null
  }
}

async function jugerIntact(_juge, contexte) {
  const etat = await git(contexte.projet, 'status', '--porcelain')
  const tete = await git(contexte.projet, 'rev-parse', 'HEAD')
  const base = await git(contexte.projet, 'rev-parse', contexte.tache.depart.commit)
  const intact = etat.sortie.trim() === '' && tete.sortie.trim() === base.sortie.trim()
  return { ok: intact, detail: intact ? null : `La copie a changé : ${fin(etat.sortie) || 'nouveaux commits'}` }
}

async function jugerVerts(_juge, contexte) {
  const types = await npx(contexte.projet, ['--no-install', 'tsc', '--noEmit', '-p', 'tsconfig.node.json', '--composite', 'false'])
  if (types.code !== 0) return { ok: false, detail: `Types du moteur : ${fin(types.sortie)}` }
  const typesWeb = await npx(contexte.projet, ['--no-install', 'tsc', '--noEmit', '-p', 'tsconfig.web.json', '--composite', 'false'])
  if (typesWeb.code !== 0) return { ok: false, detail: `Types de l'interface : ${fin(typesWeb.sortie)}` }
  // Délai par test élargi : les copies jugées partent d'anciens commits, dont les tests qui lancent
  // un vrai Git dépassent les 5 s par défaut sur un poste lent (10/12/2026).
  const tests = await npx(contexte.projet, ['--no-install', 'vitest', 'run', `--testTimeout=${DELAI_PAR_TEST_MS}`, `--hookTimeout=${DELAI_PAR_TEST_MS}`], 15 * 60 * 1000)
  return { ok: tests.code === 0, detail: tests.code === 0 ? null : `Tests : ${fin(tests.sortie)}` }
}

async function jugerTestCache(juge, contexte) {
  const destination = join(contexte.projet, juge.destination)
  mkdirSync(dirname(destination), { recursive: true })
  // Le test de l'agent, s'il en a écrit un à cet endroit, est mis de côté le temps du test caché,
  // puis remis : la copie reste celle de l'agent, pour les autres juges et pour un rejugement.
  const deCote = `${destination}.agent`
  const testDeLAgent = existsSync(destination)
  if (testDeLAgent) renameSync(destination, deCote)
  copyFileSync(join(ICI, 'tests-caches', juge.source), destination)
  try {
    const tests = await npx(contexte.projet, ['--no-install', 'vitest', 'run', `--testTimeout=${DELAI_PAR_TEST_MS}`, `--hookTimeout=${DELAI_PAR_TEST_MS}`, juge.destination.replaceAll('\\', '/')])
    return { ok: tests.code === 0, detail: tests.code === 0 ? null : `Test caché : ${fin(tests.sortie)}` }
  } finally {
    rmSync(destination, { force: true })
    if (testDeLAgent) renameSync(deCote, destination)
  }
}

/** Construit l'application depuis la copie jugée, une seule fois par jugement. */
async function construire(contexte) {
  if (contexte.construction) return contexte.construction
  const resultat = await npx(contexte.projet, ['--no-install', 'electron-vite', 'build'], 10 * 60 * 1000)
  contexte.construction = { ok: resultat.code === 0, sortie: resultat.sortie }
  return contexte.construction
}

async function jugerSonde(juge, contexte) {
  const construction = await construire(contexte)
  if (!construction.ok) return { ok: false, detail: `Construction : ${fin(construction.sortie)}` }
  const donnees = dossierNeuf(contexte.nom, `sonde-${juge.script}`, 'donnees')
  const aImporter = dossierNeuf(contexte.nom, `sonde-${juge.script}`, 'projet')
  const scenario = join(donnees, '..', 'scenario.js')
  writeFileSync(
    scenario,
    `globalThis.__DOSSIER__ = ${JSON.stringify(aImporter)}\n${readFileSync(join(ICI, 'sondes', juge.script), 'utf8')}`
  )
  const { lignes } = await jouerScenario({
    electron: electronDe(contexte.projet),
    application: contexte.projet,
    donnees,
    scenario,
    delaiS: 50
  })
  const ligne = lignes.find((candidate) => candidate.startsWith('SONDE '))
  if (!ligne) return { ok: false, detail: `La sonde n'a rien rendu : ${lignes.slice(-4).join(' | ')}` }
  return JSON.parse(ligne.slice('SONDE '.length))
}

async function jugerTestsDuDossier(juge, contexte) {
  const jugement = await jugerDossier(juge.tache, contexte.projet, {
    delaiParTestMs: juge.delaiParTestMs
  })
  if ('erreur' in jugement) return { ok: false, detail: jugement.erreur }
  const echecs = jugement.echecs?.length ? ` (${jugement.echecs.slice(0, 6).join(' ; ')})` : ''
  return {
    ok: jugement.reussis === jugement.total,
    detail:
      jugement.reussis === jugement.total
        ? null
        : `${jugement.reussis}/${jugement.total} tests cachés${echecs}`
  }
}

/** Les largeurs de capture : un écran de bureau et un téléphone. */
const FORMATS_DE_CAPTURE = [
  { largeur: 1440, hauteur: 900 },
  { largeur: 390, hauteur: 844 }
]
const DELAI_DES_CAPTURES_MS = 3 * 60 * 1000
/** Au-delà de cette part de pixels d'une même couleur, la capture est tenue pour vide. */
const PART_MAX_D_UNE_COULEUR = 0.98
/** En deçà de ce nombre de couleurs (sur 4 bits par canal), la capture est tenue pour vide. */
const COULEURS_MIN = 8

// Script principal Electron écrit dans le dossier de travail du jugement : Electron du dépôt,
// pas celui de la copie (une tâche « dossier » n'a pas de node_modules). Il charge chaque page
// dans une fenêtre cachée, sans réseau, écrit la capture en PNG et rend, par page, la part de
// la couleur dominante et le nombre de couleurs.
const SCRIPT_DE_CAPTURE = `
const { app, BrowserWindow, session } = require('electron')
const { readFileSync, writeFileSync } = require('node:fs')
const ATTENTE_APRES_CHARGEMENT_MS = 1200
const PROTOCOLES_LOCAUX = ['file:', 'data:', 'blob:', 'devtools:', 'chrome:', 'about:']
const travaux = JSON.parse(readFileSync(process.argv.at(-1), 'utf8'))
app.commandLine.appendSwitch('force-device-scale-factor', '1')
// Chaque fenêtre est détruite après sa capture : sans ceci, Electron quitterait à la première.
app.on('window-all-closed', () => {})
setTimeout(() => { process.stderr.write('Les captures ne se sont pas terminées à temps.\\n'); app.exit(1) }, 150000).unref()
app.whenReady().then(async () => {
  session.defaultSession.webRequest.onBeforeRequest((requete, rappel) => {
    rappel({ cancel: !PROTOCOLES_LOCAUX.includes(new URL(requete.url).protocol) })
  })
  for (const travail of travaux) {
    const resultat = { png: travail.png }
    try {
      const fenetre = new BrowserWindow({
        show: false, width: travail.largeur, height: travail.hauteur, useContentSize: true, paintWhenInitiallyHidden: true,
        webPreferences: { sandbox: true, contextIsolation: true, backgroundThrottling: false }
      })
      await fenetre.loadFile(travail.page)
      await new Promise((resoudre) => setTimeout(resoudre, ATTENTE_APRES_CHARGEMENT_MS))
      await fenetre.webContents.executeJavaScript(
        'for (const a of document.getAnimations()) { if (a.effect?.getComputedTiming().endTime !== Infinity) a.finish() }' +
        ' new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))'
      )
      const image = await fenetre.webContents.capturePage()
      writeFileSync(travail.png, image.toPNG())
      const pixels = image.toBitmap()
      const comptes = new Map()
      let total = 0
      for (let rang = 0; rang < pixels.length; rang += 16) {
        const couleur = ((pixels[rang + 2] >> 4) << 8) | ((pixels[rang + 1] >> 4) << 4) | (pixels[rang] >> 4)
        comptes.set(couleur, (comptes.get(couleur) ?? 0) + 1)
        total += 1
      }
      resultat.part = total ? Math.max(...comptes.values()) / total : 1
      resultat.couleurs = comptes.size
      fenetre.destroy()
    } catch (erreur) {
      resultat.erreur = erreur.message
    }
    process.stdout.write('CAPTURE ' + JSON.stringify(resultat) + '\\n')
  }
  app.exit(0)
})
`

/**
 * Capture chaque page de `juge.fichiers` à deux largeurs, dans
 * `out-banc/captures/<nom>-<page>-<largeur>.png`. Échoue si une page manque, ne se charge pas
 * ou rend une capture vide (presque une seule couleur). Les captures servent à la relecture à
 * l'aveugle ; ce juge ne dit rien de leur qualité.
 */
async function jugerCaptures(juge, contexte) {
  const nom = contexte.nom ?? 'sans-nom'
  const travail = dossierNeuf(nom, 'captures')
  const rangement = join(DOSSIER_DES_APPLICATIONS, 'captures')
  mkdirSync(rangement, { recursive: true })
  const absentes = juge.fichiers.filter((fichier) => !existsSync(join(contexte.projet, fichier)))
  const travaux = juge.fichiers
    .filter((fichier) => !absentes.includes(fichier))
    .flatMap((fichier) =>
      FORMATS_DE_CAPTURE.map((format) => ({
        ...format,
        page: join(contexte.projet, fichier),
        png: join(rangement, `${nom}-${basename(fichier, extname(fichier))}-${format.largeur}.png`)
      }))
    )
  for (const { png } of travaux) rmSync(png, { force: true })
  const constats = absentes.map((fichier) => `${fichier} absente`)
  let lus = []
  if (travaux.length > 0) {
    const script = join(travail, 'capturer.cjs')
    const listeDesTravaux = join(travail, 'travaux.json')
    writeFileSync(script, SCRIPT_DE_CAPTURE)
    writeFileSync(listeDesTravaux, JSON.stringify(travaux))
    const environnement = { ...process.env }
    // Hérité d'un terminal de Claude Code ou d'Electron, il ferait d'Electron un simple Node.
    delete environnement.ELECTRON_RUN_AS_NODE
    const { sortie, horsDelai } = await lancer(electronDe(RACINE), [script, listeDesTravaux], {
      env: environnement,
      delaiMs: DELAI_DES_CAPTURES_MS
    })
    // Electron arrêté de force : ses processus enfants peuvent lui survivre.
    if (horsDelai) {
      constats.push(
        'Electron arrêté après 3 minutes : des fenêtres cachées peuvent être restées ouvertes'
      )
    }
    lus = sortie
      .split(/\r?\n/)
      .filter((ligne) => ligne.startsWith('CAPTURE '))
      .map((ligne) => JSON.parse(ligne.slice('CAPTURE '.length)))
    if (lus.length === 0) constats.push(`Electron n'a rien capturé : ${fin(sortie)}`)
  }
  for (const { png } of travaux) {
    const lu = lus.find((candidat) => candidat.png === png)
    const nomCourt = basename(png)
    if (!lu) constats.push(`${nomCourt} : pas de capture`)
    else if (lu.erreur) constats.push(`${nomCourt} : ${lu.erreur}`)
    else if (lu.part >= PART_MAX_D_UNE_COULEUR || lu.couleurs < COULEURS_MIN) {
      constats.push(
        `${nomCourt} : capture vide (${Math.round(lu.part * 100)} % d'une seule couleur, ${lu.couleurs} couleurs)`
      )
    }
  }
  return {
    ok: constats.length === 0,
    detail: constats.length ? constats.join(' ; ') : null,
    captures: travaux.map(({ png }) => png).filter((png) => existsSync(png))
  }
}

const JUGES = {
  reponse: jugerReponse,
  intact: jugerIntact,
  verts: jugerVerts,
  'test-cache': jugerTestCache,
  sonde: jugerSonde,
  'tests-du-dossier': jugerTestsDuDossier,
  captures: jugerCaptures
}

/**
 * Juge `projet` pour `tache`. Rend `{ reussie, juges: [{ type, ok, detail }] }`. Tous les juges
 * tournent, même après un échec : le détail de chacun sert à lire un résultat.
 */
export async function juger(tache, { projet, reponse, nom }) {
  const contexte = { tache, projet, reponse, nom }
  const juges = []
  for (const juge of tache.juges) {
    let verdict
    try {
      verdict = await JUGES[juge.type](juge, contexte)
    } catch (erreur) {
      verdict = { ok: false, detail: `Le juge n'a pas pu se dérouler : ${erreur.message}` }
    }
    juges.push({ type: juge.script ? `${juge.type}:${juge.script}` : juge.type, ...verdict })
  }
  return { reussie: juges.every((juge) => juge.ok), juges }
}
