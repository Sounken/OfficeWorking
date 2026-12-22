import { fileURLToPath } from 'url'

/** Vrai si l'adresse est celle de la page de l'application : le même fichier en version
 *  construite, la même origine en développement. L'ancre (`#/fil/…`) ne compte pas. */
export function memePage(adresse: string, attendue: string): boolean {
  try {
    const a = new URL(adresse)
    const b = new URL(attendue)
    if (a.protocol !== b.protocol) return false
    // Comparés en chemins : Chromium et Node n'encodent pas les mêmes caractères. Sous Windows,
    // la casse d'un chemin ne compte pas.
    if (b.protocol === 'file:') {
      return fichierDe(a).toLowerCase() === fichierDe(b).toLowerCase()
    }
    return a.origin === b.origin
  } catch {
    return false
  }
}

function fichierDe(url: URL): string {
  return fileURLToPath(new URL(url.pathname, `file://${url.host}`))
}
