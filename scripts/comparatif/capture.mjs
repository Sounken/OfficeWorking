// Capture d'une page locale en 1440 × 900, par l'Electron du projet.

import { execFile } from 'node:child_process'
import { existsSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ICI = dirname(fileURLToPath(import.meta.url))
const DELAI_MS = 60 * 1000
/** Lu depuis Node, le paquet `electron` donne le chemin de son exécutable. */
const ELECTRON = createRequire(import.meta.url)('electron')

/** Écrit la capture de `page` dans `capture`. Rend `null`, ou la raison de l'échec. */
export function capturer(page, capture) {
  const environnement = { ...process.env }
  // Hérité d'un terminal de Claude Code ou d'Electron, il ferait d'Electron un simple Node.
  delete environnement.ELECTRON_RUN_AS_NODE
  return new Promise((resoudre) => {
    execFile(
      ELECTRON,
      [join(ICI, 'capture-electron.mjs'), page, capture],
      { env: environnement, timeout: DELAI_MS, windowsHide: true },
      (erreur, _sortie, erreurs) => {
        // Electron peut sortir en 0 sans rien écrire : seul le fichier produit fait foi.
        if (existsSync(capture) && statSync(capture).size > 0) return resoudre(null)
        // Les lignes entre crochets sont le journal interne de Chromium, pas notre message.
        const raison = erreurs
          .split('\n')
          .filter((ligne) => ligne.trim() && !ligne.startsWith('['))
          .at(-1)
        resoudre(
          erreur?.killed
            ? 'La capture ne s’est pas terminée en une minute.'
            : `La capture a échoué${raison ? ` : ${raison}` : '.'}`
        )
      }
    )
  })
}
