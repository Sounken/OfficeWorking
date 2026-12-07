// Contrôles automatiques d'une page de la tâche `interface` : joués dans la page par l'Electron
// du projet, plus ce qui se lit dans son texte.

import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { lancerElectron } from './electron.mjs'

const DELAI_MS = 2 * 60 * 1000

/** Ce qui se vérifie sans ouvrir la page. */
function controlesDuTexte(page) {
  const texte = readFileSync(page, 'utf8')
  return [
    {
      libelle: 'Les animations tiennent compte de « prefers-reduced-motion »',
      echec: texte.includes('prefers-reduced-motion') ? null : 'la page n’en parle nulle part'
    }
  ]
}

/**
 * Joue les contrôles sur `page`. Rend `{ total, reussis, echecs: [{ libelle, detail }] }`, ou
 * `{ erreur }` quand ils n'ont pas pu se dérouler : jamais un succès par défaut.
 */
export async function controler(page) {
  const dossier = mkdtempSync(join(tmpdir(), 'comparatif-controles-'))
  const sortie = join(dossier, 'resultats.json')
  try {
    const { horsDelai, raison } = await lancerElectron(
      'controles-electron.mjs',
      [page, sortie],
      DELAI_MS
    )
    if (!existsSync(sortie)) {
      return {
        erreur: horsDelai
          ? 'Les contrôles ne se sont pas terminés en deux minutes.'
          : (raison ?? 'Les contrôles n’ont rien rendu.')
      }
    }
    const resultats = [...JSON.parse(readFileSync(sortie, 'utf8')), ...controlesDuTexte(page)]
    const echecs = resultats
      .filter(({ echec }) => echec !== null)
      .map(({ libelle, echec }) => ({ libelle, detail: echec }))
    return { total: resultats.length, reussis: resultats.length - echecs.length, echecs }
  } finally {
    rmSync(dossier, { recursive: true, force: true })
  }
}
