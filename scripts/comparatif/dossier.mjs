// Le dossier jetable d'une séance, et le jugement de ce que l'agent y a laissé.

import { execFile, execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { dossierDeTache } from './banc.mjs'

/** Au-delà, le code jugé tourne en rond : un test bloqué n'est pas un test réussi. */
const DELAI_DES_TESTS_MS = 2 * 60 * 1000
const DELAI_PAR_TEST_MS = 10 * 1000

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
 * Lance les tests cachés de la tâche sur `dossier`. Rend `{ reussis, total }`, ou
 * `{ erreur }` quand les tests n'ont pas pu donner de décompte : ce n'est jamais un succès.
 */
export function jugerDossier(tacheId, dossier) {
  const dossierDesTests = dossierDeTache(tacheId, 'tests-caches')
  const fichiers = readdirSync(dossierDesTests)
    .filter((nom) => nom.endsWith('.test.mjs'))
    .map((nom) => join(dossierDesTests, nom))
  const arguments_ = [
    '--test',
    '--test-reporter=tap',
    `--test-timeout=${DELAI_PAR_TEST_MS}`,
    ...fichiers
  ]
  return new Promise((resoudre) => {
    execFile(
      process.execPath,
      arguments_,
      {
        cwd: dossierDesTests,
        env: { ...process.env, DOSSIER_TESTE: dossier },
        timeout: DELAI_DES_TESTS_MS,
        maxBuffer: 16 * 1024 * 1024,
        windowsHide: true
      },
      (erreur, sortie) => {
        // Un test en échec fait sortir node --test en erreur : seul le décompte TAP fait foi.
        const total = lireCompteur(sortie, 'tests')
        const reussis = lireCompteur(sortie, 'pass')
        if (total !== null && reussis !== null) return resoudre({ reussis, total })
        resoudre({
          erreur: erreur?.killed
            ? 'Les tests cachés ne se sont pas terminés en deux minutes.'
            : 'Les tests cachés n’ont pas rendu de décompte.'
        })
      }
    )
  })
}
