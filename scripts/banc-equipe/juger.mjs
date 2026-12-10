// Les juges : ce qui dit, sans personne, si une tâche est réussie. Un juge qui ne peut pas se
// dérouler rend un échec, jamais un succès par défaut.

import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { jugerDossier } from '../comparatif/dossier.mjs'
import { dossierNeuf, electronDe, git, jouerScenario, npx } from './outils.mjs'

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
  const tests = await npx(contexte.projet, ['--no-install', 'vitest', 'run', `--testTimeout=${DELAI_PAR_TEST_MS}`], 15 * 60 * 1000)
  return { ok: tests.code === 0, detail: tests.code === 0 ? null : `Tests : ${fin(tests.sortie)}` }
}

async function jugerTestCache(juge, contexte) {
  const destination = join(contexte.projet, juge.destination)
  mkdirSync(dirname(destination), { recursive: true })
  // Le test de l'agent, s'il en a écrit un à cet endroit, est gardé à côté.
  if (existsSync(destination)) copyFileSync(destination, `${destination}.agent`)
  copyFileSync(join(ICI, 'tests-caches', juge.source), destination)
  const tests = await npx(contexte.projet, ['--no-install', 'vitest', 'run', `--testTimeout=${DELAI_PAR_TEST_MS}`, juge.destination.replaceAll('\\', '/')])
  return { ok: tests.code === 0, detail: tests.code === 0 ? null : `Test caché : ${fin(tests.sortie)}` }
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
  const jugement = await jugerDossier(juge.tache, contexte.projet)
  if ('erreur' in jugement) return { ok: false, detail: jugement.erreur }
  return {
    ok: jugement.reussis === jugement.total,
    detail: jugement.reussis === jugement.total ? null : `${jugement.reussis}/${jugement.total} tests cachés`
  }
}

const JUGES = {
  reponse: jugerReponse,
  intact: jugerIntact,
  verts: jugerVerts,
  'test-cache': jugerTestCache,
  sonde: jugerSonde,
  'tests-du-dossier': jugerTestsDuDossier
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
