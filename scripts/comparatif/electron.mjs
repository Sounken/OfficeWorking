// Lance un script du banc dans l'Electron du projet (une fenêtre cachée pour charger une page).

import { execFile } from 'node:child_process'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ICI = dirname(fileURLToPath(import.meta.url))
/** Lu depuis Node, le paquet `electron` donne le chemin de son exécutable. */
const ELECTRON = createRequire(import.meta.url)('electron')

/**
 * Lance `script` (un fichier de ce dossier) avec ses arguments. Rend `{ horsDelai, raison }` :
 * `raison` est la dernière ligne que le script a écrite sur sa sortie d'erreur, ou `null`.
 * Electron peut sortir en 0 sans avoir rien fait : c'est le fichier attendu qui fait foi.
 */
export function lancerElectron(script, argumentsDuScript, delaiMs) {
  const environnement = { ...process.env }
  // Hérité d'un terminal de Claude Code ou d'Electron, il ferait d'Electron un simple Node.
  delete environnement.ELECTRON_RUN_AS_NODE
  return new Promise((resoudre) => {
    execFile(
      ELECTRON,
      [join(ICI, script), ...argumentsDuScript],
      { env: environnement, timeout: delaiMs, windowsHide: true },
      (erreur, _sortie, erreurs) => {
        // Les lignes entre crochets sont le journal interne de Chromium, pas notre message.
        const raison = erreurs
          .split('\n')
          .filter((ligne) => ligne.trim() && !ligne.startsWith('['))
          .at(-1)
        resoudre({ horsDelai: erreur?.killed === true, raison: raison?.trim() ?? null })
      }
    )
  })
}
