// Capture d'une page locale en 1440 × 900, par l'Electron du projet.

import { existsSync, statSync } from 'node:fs'
import { lancerElectron } from './electron.mjs'

const DELAI_MS = 60 * 1000

/** Écrit la capture de `page` dans `capture`. Rend `null`, ou la raison de l'échec. */
export async function capturer(page, capture) {
  const { horsDelai, raison } = await lancerElectron(
    'capture-electron.mjs',
    [page, capture],
    DELAI_MS
  )
  if (existsSync(capture) && statSync(capture).size > 0) return null
  if (horsDelai) return 'La capture ne s’est pas terminée en une minute.'
  return `La capture a échoué${raison ? ` : ${raison}` : '.'}`
}
