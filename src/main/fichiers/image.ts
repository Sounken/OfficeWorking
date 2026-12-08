import { open } from 'fs/promises'
import { win32 } from 'path'
import type { ResultatImage } from '@shared/contrat'
import { citeLeDossier, type DossierDeDonnees } from '../accords/dossier-donnees'

export const TAILLE_MAX_IMAGE = 20 * 1024 * 1024

const TYPES_PAR_EXTENSION: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp'
}

/** Assez d'octets pour reconnaître les quatre signatures (WebP : `RIFF` + taille + `WEBP`). */
const LONGUEUR_SIGNATURE = 12

/** Le type d'image que annoncent les premiers octets, ou `null`. */
export function typeSelonSignature(debut: Uint8Array): string | null {
  const commence = (...octets: number[]): boolean => octets.every((o, i) => debut[i] === o)
  if (commence(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return 'image/png'
  if (commence(0xff, 0xd8, 0xff)) return 'image/jpeg'
  if (commence(0x47, 0x49, 0x46, 0x38)) return 'image/gif'
  const webp =
    commence(0x52, 0x49, 0x46, 0x46) && [0x57, 0x45, 0x42, 0x50].every((o, i) => debut[8 + i] === o)
  return webp ? 'image/webp' : null
}

/** Le type annoncé par l'extension, ou `null` si ce n'est pas une des quatre. */
export function typeSelonExtension(chemin: string): string | null {
  return TYPES_PAR_EXTENSION[win32.extname(chemin).toLowerCase()] ?? null
}

function refus(message: string): ResultatImage {
  return { reussi: false, message }
}

/** Lit une image citée dans un message. Un chemin refusé est un échec attendu : une phrase
 *  pour l'utilisateur, jamais une exception. */
export async function lireImage(chemin: string, dossier: DossierDeDonnees): Promise<ResultatImage> {
  if (!win32.isAbsolute(chemin) || !/^[a-zA-Z]:[\\/]/.test(chemin)) {
    return refus(`Ce n'est pas un chemin absolu : ${chemin}`)
  }
  const typeAttendu = typeSelonExtension(chemin)
  if (!typeAttendu)
    return refus(`Ce fichier n'est pas une image PNG, JPEG, GIF ou WebP : ${chemin}`)
  if (citeLeDossier(chemin, dossier)) {
    return refus("Le dossier de données d'OfficeWorking n'est pas ouvert aux images.")
  }

  const fichier = await open(chemin, 'r').catch(() => null)
  if (!fichier) return refus(`L'image est introuvable ou n'a pas pu être ouverte : ${chemin}`)
  try {
    // Taille lue sur le fichier ouvert, et lecture bornée : un fichier qui grossit entre-temps
    // ne se charge pas en entier en mémoire.
    const infos = await fichier.stat()
    if (!infos.isFile()) return refus(`L'image est introuvable : ${chemin}`)
    if (infos.size > TAILLE_MAX_IMAGE) return refus(`L'image dépasse 20 Mo : ${chemin}`)
    const tampon = Buffer.alloc(infos.size)
    const { bytesRead } = await fichier.read(tampon, 0, infos.size, 0)
    const octets = tampon.subarray(0, bytesRead)
    const type = typeSelonSignature(octets.subarray(0, LONGUEUR_SIGNATURE))
    if (!type) return refus(`Le contenu n'est pas celui d'une image : ${chemin}`)
    return { reussi: true, adresse: `data:${type};base64,${octets.toString('base64')}` }
  } finally {
    await fichier.close()
  }
}
