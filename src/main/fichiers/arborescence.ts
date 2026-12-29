import { open, readdir, realpath, stat } from 'fs/promises'
import { isAbsolute, join, relative, resolve } from 'path'
import type { ContenuFichier, EntreeDossier, FichiersTrouves, ResultatImage } from '@shared/contrat'
import { filtresDu, git } from '../missions/fichiers-touches-acces'
import { typeSelonExtension } from './image'

// L'onglet « Fichiers » : les dossiers du projet, lus au dépliage. Lecture seule.

const TEXTE_MAX_OCTETS = 512 * 1024
const RESULTATS_MAX = 100
/** Le dossier interne de Git n'a rien à lire ici, et compte des milliers de fichiers. */
const CACHES = new Set(['.git'])

function dehors(racine: string, chemin: string): boolean {
  const ecart = relative(racine, chemin)
  return ecart === '..' || /^\.\.[\\/]/.test(ecart) || isAbsolute(ecart)
}

/** Le chemin réel d'un élément du projet. En sortir est refusé, par `..` comme par un lien. */
export async function cheminDansLeProjet(racine: string, chemin: unknown): Promise<string> {
  if (typeof chemin !== 'string' || chemin.includes('\0')) throw new Error('Chemin illisible.')
  const vise = resolve(racine, chemin)
  if (dehors(resolve(racine), vise)) throw new Error("Ce fichier n'est pas dans le projet.")
  const [racineReelle, reel] = await Promise.all([realpath(racine), realpath(vise)]).catch(() => {
    throw new Error(`« ${chemin} » n'existe plus dans le projet.`)
  })
  if (dehors(racineReelle, reel)) throw new Error("Ce fichier n'est pas dans le projet.")
  return reel
}

export async function listerDossier(racine: string, chemin: string): Promise<EntreeDossier[]> {
  const dossier = await cheminDansLeProjet(racine, chemin)
  const entrees = await readdir(dossier, { withFileTypes: true })
  const lues = await Promise.all(
    entrees
      .filter(({ name }) => !CACHES.has(name))
      .map(async (entree): Promise<EntreeDossier> => {
        // Un lien (dossier partagé entre copies de travail) se montre selon ce qu'il vise.
        const estDossier = entree.isSymbolicLink()
          ? await stat(join(dossier, entree.name)).then(
              (vise) => vise.isDirectory(),
              () => false
            )
          : entree.isDirectory()
        return {
          nom: entree.name,
          chemin: chemin ? `${chemin}/${entree.name}` : entree.name,
          type: estDossier ? 'dossier' : 'fichier'
        }
      })
  )
  const rang = ({ type }: EntreeDossier): number => (type === 'dossier' ? 0 : 1)
  return lues.sort(
    (a, b) => rang(a) - rang(b) || a.nom.localeCompare(b.nom, 'fr', { numeric: true })
  )
}

/** `lireImage` : la lecture d'image de l'application, qui refuse le dossier de données. */
export async function lireFichier(
  racine: string,
  chemin: string,
  lireImage: (chemin: string) => Promise<ResultatImage>
): Promise<ContenuFichier> {
  const fichier = await cheminDansLeProjet(racine, chemin)
  if (typeSelonExtension(fichier)) {
    const image = await lireImage(fichier)
    return image.reussi
      ? { type: 'image', adresse: image.adresse }
      : { type: 'illisible', raison: image.message }
  }
  const ouvert = await open(fichier, 'r')
  try {
    const infos = await ouvert.stat()
    if (!infos.isFile()) return { type: 'illisible', raison: "Ce n'est pas un fichier." }
    const tampon = Buffer.alloc(Math.min(infos.size, TEXTE_MAX_OCTETS))
    const { bytesRead } = await ouvert.read(tampon, 0, tampon.length, 0)
    const octets = tampon.subarray(0, bytesRead)
    // Un octet nul : le signe d'un fichier binaire, celui que regarde aussi Git.
    if (octets.includes(0)) {
      return { type: 'illisible', raison: "Ce fichier n'est pas du texte." }
    }
    return { type: 'texte', texte: octets.toString('utf8'), tronque: infos.size > bytesRead }
  } finally {
    await ouvert.close()
  }
}

/** Les meilleurs d'abord : le nom du fichier qui commence par le texte, puis qui le contient, puis
 *  le reste du chemin ; à égalité, le chemin le plus court. */
export function trierTrouves(chemins: readonly string[], texte: string): FichiersTrouves {
  const cherche = texte.toLowerCase().replace(/\\/g, '/')
  const rang = (chemin: string): number => {
    const nom = chemin.slice(chemin.lastIndexOf('/') + 1)
    return nom.startsWith(cherche) ? 0 : nom.includes(cherche) ? 1 : 2
  }
  const trouves = chemins
    .map((chemin) => ({ chemin, bas: chemin.toLowerCase() }))
    .filter(({ bas }) => bas.includes(cherche))
    .sort((a, b) => rang(a.bas) - rang(b.bas) || a.chemin.length - b.chemin.length)
  return {
    chemins: trouves.slice(0, RESULTATS_MAX).map(({ chemin }) => chemin),
    incomplet: trouves.length > RESULTATS_MAX
  }
}

/** Par Git, qui sait ce que le projet ignore (`node_modules`, sorties de construction). */
export async function chercherFichiers(racine: string, texte: unknown): Promise<FichiersTrouves> {
  const cherche = typeof texte === 'string' ? texte.trim() : ''
  if (cherche === '') return { chemins: [], incomplet: false }
  try {
    const options = ['ls-files', '-z', '--cached', '--others', '--exclude-standard']
    const liste = await git(racine, options, await filtresDu(racine))
    return trierTrouves([...new Set(liste.split('\0').filter(Boolean))], cherche)
  } catch (erreur) {
    console.error('Recherche de fichiers en échec', erreur)
    throw new Error('La recherche demande un projet suivi par Git.', { cause: erreur })
  }
}
