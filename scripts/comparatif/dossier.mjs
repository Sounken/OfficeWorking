// Le dossier jetable d'une séance, et le jugement de ce que l'agent y a laissé.

import { execFile, execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { dossierDeTache } from './banc.mjs'

/** Au-delà, le code jugé tourne en rond : un test bloqué n'est pas un test réussi. */
const DELAI_DES_TESTS_MS = 2 * 60 * 1000
const DELAI_PAR_TEST_MS = 10 * 1000
/** Ce que l'ensemble des tests a de plus que le délai d'un seul fichier. */
const MARGE_DES_TESTS_MS = 60 * 1000

/** Copie l'état de départ de la tâche dans un dossier temporaire neuf, suivi par Git. */
export function preparerDossier(tacheId) {
  const dossier = mkdtempSync(join(tmpdir(), `comparatif-${tacheId}-`))
  cpSync(dossierDeTache(tacheId, 'depart'), dossier, { recursive: true })
  execFileSync('git', ['init', '--quiet'], { cwd: dossier })
  return dossier
}

function lireCompteur(sortie, nom) {
  const trouve = sortie.match(new RegExp(`^# ${nom} (\\d+)$`, 'm'))
  return trouve ? Number(trouve[1]) : null
}

/**
 * Arrête `node --test` et tout ce qu'il a lancé : un test qui pilote Electron laisse sinon des
 * fenêtres cachées derrière lui. Rend ce qu'il faut en dire si l'arrêt n'est pas sûr.
 */
function arreterLesTests(enfant) {
  if (process.platform !== 'win32') {
    enfant.kill('SIGKILL')
    return ' Les processus qu’ils ont lancés (Electron) peuvent être restés ouverts.'
  }
  try {
    execFileSync('taskkill', ['/pid', String(enfant.pid), '/T', '/F'], {
      stdio: 'ignore',
      windowsHide: true
    })
    return ''
  } catch {
    enfant.kill()
    return ' Les processus qu’ils ont lancés (Electron) n’ont pas pu être arrêtés : à fermer à la main.'
  }
}

/**
 * Lance les tests cachés de la tâche sur `dossier`. Rend `{ reussis, total, echecs }` (les
 * noms des tests en échec), ou `{ erreur }` quand les tests n'ont pas pu donner de décompte :
 * ce n'est jamais un succès. `delaiParTestMs` allonge le délai de chaque fichier de test, que
 * `node --test` applique au fichier entier : une tâche qui manie des pages dans Electron en a
 * besoin.
 */
export function jugerDossier(tacheId, dossier, { delaiParTestMs = DELAI_PAR_TEST_MS } = {}) {
  const dossierDesTests = dossierDeTache(tacheId, 'tests-caches')
  const fichiers = readdirSync(dossierDesTests)
    .filter((nom) => nom.endsWith('.test.mjs'))
    .map((nom) => join(dossierDesTests, nom))
  const arguments_ = [
    '--test',
    '--test-reporter=tap',
    `--test-timeout=${delaiParTestMs}`,
    ...fichiers
  ]
  const delaiTotalMs = Math.max(DELAI_DES_TESTS_MS, delaiParTestMs + MARGE_DES_TESTS_MS)
  return new Promise((resoudre) => {
    let arret = null
    const enfant = execFile(
      process.execPath,
      arguments_,
      {
        cwd: dossierDesTests,
        env: { ...process.env, DOSSIER_TESTE: dossier },
        maxBuffer: 16 * 1024 * 1024,
        windowsHide: true
      },
      (_erreur, sortie) => {
        clearTimeout(minuteur)
        // Un test en échec fait sortir node --test en erreur : seul le décompte TAP fait foi.
        const total = lireCompteur(sortie, 'tests')
        const reussis = lireCompteur(sortie, 'pass')
        const echecs = [...sortie.matchAll(/^\s*not ok \d+ - (.+)$/gm)].map((trouve) => trouve[1])
        if (arret === null && total !== null && reussis !== null) {
          return resoudre({ reussis, total, echecs })
        }
        resoudre({
          erreur:
            arret !== null
              ? `Les tests cachés ne se sont pas terminés en ${Math.round(delaiTotalMs / 60_000)} minutes.${arret}`
              : 'Les tests cachés n’ont pas rendu de décompte.'
        })
      }
    )
    const minuteur = setTimeout(() => {
      arret = arreterLesTests(enfant)
    }, delaiTotalMs)
  })
}
