// Les résultats du banc : un fichier JSON suivi, une entrée par (variante, passe, tâche).

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { RACINE } from './taches.mjs'

export const FICHIER_DES_RESULTATS = join(RACINE, 'docs', 'banc-equipe', 'resultats.json')

export function lireResultats() {
  return existsSync(FICHIER_DES_RESULTATS) ? JSON.parse(readFileSync(FICHIER_DES_RESULTATS, 'utf8')) : []
}

/** Relu à chaque ajout : plusieurs tâches finissent en parallèle. Une tâche refaite remplace
 *  son entrée. */
export function ajouterResultat(resultat) {
  const autres = lireResultats().filter(
    (r) => !(r.variante === resultat.variante && r.passe === resultat.passe && r.tache === resultat.tache)
  )
  mkdirSync(dirname(FICHIER_DES_RESULTATS), { recursive: true })
  writeFileSync(FICHIER_DES_RESULTATS, JSON.stringify([...autres, resultat], null, 2))
}
