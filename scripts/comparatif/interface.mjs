// Ce que la tâche `interface` laisse à voir : la page produite, recopiée sous le dossier des
// résultats pour qu'on l'ouvre d'un clic, et sa capture en 1440 × 900.

import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { capturer } from './capture.mjs'

const PAGE = 'index.html'
const CAPTURE = 'ecran.png'

/** Le chemin de la page recueillie pour un réglage. */
export function pageRecueillie(dossierInterface, reglageId) {
  return join(dossierInterface, reglageId, PAGE)
}

/** Refait la capture d'une page déjà recueillie. Rend `null`, ou la raison de l'échec. */
export function recapturer(dossierInterface, reglageId) {
  return capturer(
    pageRecueillie(dossierInterface, reglageId),
    join(dossierInterface, reglageId, CAPTURE)
  )
}

/**
 * Recueille la page du dossier de la séance dans `<dossierInterface>/<réglage>/`. Les chemins
 * rendus sont relatifs au dossier de la page du comparatif, qui les affiche en lien.
 * Rend `{ page, capture, lignes, erreurCapture }`, ou `{ erreur }` sans page produite.
 */
export async function recueillirInterface({ dossier, reglageId, dossierInterface, dossierPage }) {
  const cible = join(dossierInterface, reglageId)
  // Les fichiers d'une séance précédente du même réglage ne doivent pas passer pour les siens.
  rmSync(cible, { recursive: true, force: true })
  const source = join(dossier, PAGE)
  if (!existsSync(source)) {
    return { erreur: `L’agent n’a pas laissé de fichier ${PAGE} dans son dossier.` }
  }
  mkdirSync(cible, { recursive: true })
  const page = join(cible, PAGE)
  copyFileSync(source, page)
  const capture = join(cible, CAPTURE)
  const erreurCapture = await capturer(page, capture)
  const enLien = (chemin) => relative(dossierPage, chemin).split(sep).join('/')
  return {
    page: enLien(page),
    capture: erreurCapture === null ? enLien(capture) : null,
    erreurCapture,
    lignes: readFileSync(page, 'utf8').trimEnd().split('\n').length
  }
}
