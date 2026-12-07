import { NOMBRE_MAX_PIECES, TAILLE_MAX_PIECE_OCTETS, type PieceAEnvoyer } from '@shared/contrat'

// Pièces choisies, collées ou déposées dans la zone de saisie, avant l'envoi. Le moteur refait
// les mêmes contrôles : ceux-ci évitent seulement d'envoyer pour rien 20 Mo par la passerelle.

export interface PieceEnAttente {
  /** Clé de la liste : deux fichiers du même nom peuvent être joints. */
  cle: string
  fichier: File
}

/** Images que la fenêtre sait montrer en vignette. */
const IMAGES_AFFICHABLES = new Set([
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'image/bmp'
])

export function estImageAffichable(typeMime: string): boolean {
  return IMAGES_AFFICHABLES.has(typeMime)
}

/** Chromium nomme « image.png » toute image collée : une capture d'écran prend la date. */
const NOM_D_IMAGE_COLLEE = /^image\.(\w+)$/

function deuxChiffres(nombre: number): string {
  return String(nombre).padStart(2, '0')
}

/** Renomme une image collée du presse-papiers : « Capture 2026-12-07 10-53-41.png ». */
export function nommerImageCollee(fichier: File, date: Date): File {
  const extension = NOM_D_IMAGE_COLLEE.exec(fichier.name)?.[1]
  if (!extension) return fichier
  const jour = `${date.getFullYear()}-${deuxChiffres(date.getMonth() + 1)}-${deuxChiffres(date.getDate())}`
  const heure = `${deuxChiffres(date.getHours())}-${deuxChiffres(date.getMinutes())}-${deuxChiffres(date.getSeconds())}`
  return new File([fichier], `Capture ${jour} ${heure}.${extension}`, { type: fichier.type })
}

/** Ajoute les fichiers à la liste. Ceux qui ne peuvent pas partir sont laissés de côté, et la
 *  première raison est rendue en une phrase. */
export function ajouterFichiers(
  enAttente: readonly PieceEnAttente[],
  fichiers: readonly File[]
): { enAttente: PieceEnAttente[]; erreur: string | null } {
  const liste = [...enAttente]
  let erreur: string | null = null
  for (const fichier of fichiers) {
    const refus =
      liste.length >= NOMBRE_MAX_PIECES
        ? `Un message porte ${NOMBRE_MAX_PIECES} pièces jointes au plus.`
        : fichier.size === 0
          ? `Le fichier « ${fichier.name} » est vide, ou c'est un dossier.`
          : fichier.size > TAILLE_MAX_PIECE_OCTETS
            ? `Le fichier « ${fichier.name} » dépasse ${TAILLE_MAX_PIECE_OCTETS / (1024 * 1024)} Mo.`
            : null
    if (refus) {
      erreur ??= refus
      continue
    }
    liste.push({ cle: crypto.randomUUID(), fichier })
  }
  return { enAttente: liste, erreur }
}

/** Lit le contenu des pièces pour les confier au moteur. */
export async function versPiecesAEnvoyer(
  enAttente: readonly PieceEnAttente[]
): Promise<PieceAEnvoyer[]> {
  return Promise.all(
    enAttente.map(async ({ fichier }) => ({
      nom: fichier.name,
      typeMime: fichier.type || 'application/octet-stream',
      contenu: new Uint8Array(await fichier.arrayBuffer())
    }))
  )
}
