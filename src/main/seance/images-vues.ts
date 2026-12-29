import { existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'fs'
import { basename, join } from 'path'
import { app } from 'electron'

// Ce qu'un agent regarde (fichier lu, photo d'une page) se revoit dans son journal. L'image est
// copiée : l'agent réécrit souvent le même fichier, et une photo de page n'en a pas.

const JOURS_GARDES = 7
const EXTENSIONS: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp'
}

function estObjet(valeur: unknown): valeur is Record<string, unknown> {
  return typeof valeur === 'object' && valeur !== null
}

/** Hors du dossier de données, que la lecture d'images de l'application refuse. */
const dossierDesImages = (): string => join(app.getPath('temp'), 'officeworking-images')

/** Les images d'un résultat d'outil : leur extension et leur contenu en base64. */
export function imagesDuResultat(contenu: unknown): { extension: string; donnees: string }[] {
  if (!Array.isArray(contenu)) return []
  return contenu.flatMap((bloc: unknown) => {
    if (!estObjet(bloc) || bloc.type !== 'image' || !estObjet(bloc.source)) return []
    const { media_type: type, data } = bloc.source
    const extension = typeof type === 'string' ? EXTENSIONS[type] : undefined
    return extension && typeof data === 'string' ? [{ extension, donnees: data }] : []
  })
}

/** Copie les images d'un résultat et rend leurs chemins. Un disque plein ne coupe pas le tour :
 *  l'action s'affiche alors sans image. */
export function garderLesImages(idAction: string, contenu: unknown): string[] {
  const images = imagesDuResultat(contenu)
  if (images.length === 0) return []
  const dossier = dossierDesImages()
  const nom = idAction.replace(/[^\w-]/g, '')
  try {
    mkdirSync(dossier, { recursive: true })
    // L'application peut rester ouverte des semaines : le démarrage ne suffit pas.
    effacerLesVieillesImages()
    return images.map(({ extension, donnees }, rang) => {
      const chemin = join(dossier, `${nom}-${rang + 1}.${extension}`)
      writeFileSync(chemin, Buffer.from(donnees, 'base64'))
      return chemin
    })
  } catch (erreur) {
    console.error("Image vue par l'agent non gardée", erreur)
    return []
  }
}

/** Une photo peut montrer des données : elle ne reste pas sur le poste au-delà de quelques jours. */
export function effacerLesVieillesImages(): void {
  const limite = Date.now() - JOURS_GARDES * 24 * 60 * 60 * 1000
  effacer((chemin) => statSync(chemin).mtimeMs < limite)
}

/** Avec le fil supprimé partent les images que ses agents ont vues. */
export function effacerLesImages(chemins: readonly string[]): void {
  const noms = new Set(chemins.map((chemin) => basename(chemin)))
  if (noms.size > 0) effacer((chemin) => noms.has(basename(chemin)))
}

function effacer(aEffacer: (chemin: string) => boolean): void {
  const dossier = dossierDesImages()
  if (!existsSync(dossier)) return
  for (const nom of readdirSync(dossier)) {
    const chemin = join(dossier, nom)
    try {
      if (aEffacer(chemin)) rmSync(chemin)
    } catch (erreur) {
      // Un fichier tenu par un autre programme n'empêche pas d'effacer les suivants.
      console.error('Image non effacée', erreur)
    }
  }
}
