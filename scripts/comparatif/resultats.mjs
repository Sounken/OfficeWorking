// Le fichier des résultats : une entrée par séance (tâche × réglage), réécrite après chaque
// séance pour qu'une interruption ne perde que la séance en cours.

import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { CHEMINS } from './banc.mjs'

const VERSION = 1

export function lireSeances(chemin = CHEMINS.resultats) {
  if (!existsSync(chemin)) return []
  // Un éditeur Windows peut avoir ajouté une marque d'ordre des octets, que JSON refuse.
  const contenu = JSON.parse(readFileSync(chemin, 'utf8').replace(/^\uFEFF/, ''))
  if (contenu.version !== VERSION || !Array.isArray(contenu.seances)) {
    throw new Error(`Le fichier ${chemin} n'a pas la forme attendue (version ${VERSION}).`)
  }
  return contenu.seances
}

export function ecrireSeances(seances, chemin = CHEMINS.resultats) {
  mkdirSync(dirname(chemin), { recursive: true })
  const provisoire = `${chemin}.provisoire`
  writeFileSync(provisoire, `${JSON.stringify({ version: VERSION, seances }, null, 2)}\n`)
  // Le renommage remplace le fichier d'un coup : jamais de résultats à moitié écrits.
  renameSync(provisoire, chemin)
}

/** Les séances, la nouvelle remplaçant celle du même couple tâche × réglage. */
export function remplacerSeance(seances, nouvelle) {
  return [
    ...seances.filter(
      (seance) => seance.tache !== nouvelle.tache || seance.reglage !== nouvelle.reglage
    ),
    nouvelle
  ]
}
