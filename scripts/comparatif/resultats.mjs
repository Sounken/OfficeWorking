// Le fichier des résultats : une entrée par séance (tâche × réglage), réécrite après chaque
// séance pour qu'une interruption ne perde que la séance en cours.

import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { CHEMINS } from './banc.mjs'

const VERSION = 1

export function lireSeances() {
  if (!existsSync(CHEMINS.resultats)) return []
  // Un éditeur Windows peut avoir ajouté une marque d'ordre des octets, que JSON refuse.
  const contenu = JSON.parse(readFileSync(CHEMINS.resultats, 'utf8').replace(/^\uFEFF/, ''))
  if (contenu.version !== VERSION || !Array.isArray(contenu.seances)) {
    throw new Error(
      `Le fichier ${CHEMINS.resultats} n'a pas la forme attendue (version ${VERSION}).`
    )
  }
  return contenu.seances
}

export function ecrireSeances(seances) {
  mkdirSync(dirname(CHEMINS.resultats), { recursive: true })
  const provisoire = `${CHEMINS.resultats}.provisoire`
  writeFileSync(provisoire, `${JSON.stringify({ version: VERSION, seances }, null, 2)}\n`)
  // Le renommage remplace le fichier d'un coup : jamais de résultats à moitié écrits.
  renameSync(provisoire, CHEMINS.resultats)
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
