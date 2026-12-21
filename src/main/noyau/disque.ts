import { appendFileSync, closeSync, fstatSync, openSync, readSync, renameSync } from 'fs'

// Écritures qui tiennent face à Windows : un antivirus, une sauvegarde ou l'indexation peuvent
// tenir un fichier quelques instants, et Windows refuse alors de le remplacer. Sans Electron :
// testable seul.

/** Codes d'un fichier tenu par un autre programme : réessayer a un sens. Un disque plein ou un
 *  dossier absent n'en font pas partie. */
const CODES_FICHIER_TENU = new Set(['EPERM', 'EBUSY', 'EACCES'])
/** Attentes entre les essais : 620 ms au plus, assez pour un antivirus sans figer la fenêtre. */
const ATTENTES_MS = [20, 40, 80, 160, 320]

/** Attend sans rendre la main : les écritures de l'application sont synchrones. */
function patienter(ms: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
}

/** Lance l'opération et la reprend tant que le fichier est tenu par un autre programme. */
export function avecReprises<T>(operation: () => T, attendre: (ms: number) => void = patienter): T {
  for (const attente of ATTENTES_MS) {
    try {
      return operation()
    } catch (erreur) {
      const code = (erreur as NodeJS.ErrnoException).code
      if (!code || !CODES_FICHIER_TENU.has(code)) throw erreur
      attendre(attente)
    }
  }
  return operation()
}

/** Remplace `vers` par `de`, d'un coup. */
export function remplacer(de: string, vers: string): void {
  avecReprises(() => renameSync(de, vers))
}

/** Vrai si le fichier finit au milieu d'une ligne : une écriture a été coupée. */
function finitAuMilieuDUneLigne(chemin: string): boolean {
  let fd: number
  try {
    fd = openSync(chemin, 'r')
  } catch (erreur) {
    if ((erreur as NodeJS.ErrnoException).code === 'ENOENT') return false
    throw erreur
  }
  try {
    const { size } = fstatSync(fd)
    if (size === 0) return false
    const dernier = Buffer.alloc(1)
    readSync(fd, dernier, 0, 1, size - 1)
    return dernier[0] !== 0x0a
  } finally {
    closeSync(fd)
  }
}

/** Ajoute une ligne à un journal. Après une ligne coupée (panne de courant), la nouvelle commence
 *  sur la sienne : collée à la précédente, elle serait perdue avec elle. */
export function ajouterAuJournal(chemin: string, ligne: string): void {
  avecReprises(() => {
    const debut = finitAuMilieuDUneLigne(chemin) ? '\n' : ''
    appendFileSync(chemin, `${debut}${ligne}\n`, 'utf8')
  })
}
