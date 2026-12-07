import {
  NOMBRE_MAX_PIECES,
  TAILLE_MAX_PIECE_OCTETS,
  type PieceAEnvoyer,
  type PieceJointe
} from '@shared/contrat'

// Règles des pièces jointes : ce que le moteur accepte de la fenêtre, le nom du fichier sous
// lequel il range chaque pièce, et ce que l'agent en lit. Fonctions pures.

const LONGUEUR_MAX_NOM = 200
const TAILLE_MAX_LISIBLE_MO = TAILLE_MAX_PIECE_OCTETS / (1024 * 1024)
/** Une extension plus longue, ou faite d'autres caractères, n'en est pas une : on la laisse. */
const EXTENSION = /\.([a-z0-9]{1,10})$/
const TYPE_MIME = /^[a-z0-9][a-z0-9!#$&^_.+-]*\/[a-z0-9][a-z0-9!#$&^_.+-]*$/
const TYPE_INCONNU = 'application/octet-stream'

export type PiecesValides =
  { valide: true; pieces: PieceAEnvoyer[] } | { valide: false; erreur: string }

function estObjet(valeur: unknown): valeur is Record<string, unknown> {
  return typeof valeur === 'object' && valeur !== null && !Array.isArray(valeur)
}

/** Nom affiché : sans dossier ni caractère de contrôle, raccourci au besoin. */
export function nomPropre(nom: string): string {
  const sansDossier = nom.split(/[\\/]/).at(-1) ?? ''
  // eslint-disable-next-line no-control-regex -- c'est précisément ce que l'on retire.
  const lisible = sansDossier.replace(/[\u0000-\u001f\u007f]/g, '').trim()
  return lisible.length > LONGUEUR_MAX_NOM ? lisible.slice(0, LONGUEUR_MAX_NOM) : lisible
}

function typeMimePropre(typeMime: string): string {
  const minuscule = typeMime.trim().toLowerCase()
  return TYPE_MIME.test(minuscule) ? minuscule : TYPE_INCONNU
}

/** Vérifie les pièces reçues de la fenêtre, qui sont suspectes : forme, nombre, nom, taille.
 *  Rend les pièces au nom et au type nettoyés. */
export function validerPieces(pieces: unknown): PiecesValides {
  if (pieces === undefined) return { valide: true, pieces: [] }
  if (!Array.isArray(pieces))
    return { valide: false, erreur: 'Les pièces jointes sont illisibles.' }
  if (pieces.length > NOMBRE_MAX_PIECES) {
    return {
      valide: false,
      erreur: `Un message porte ${NOMBRE_MAX_PIECES} pièces jointes au plus.`
    }
  }
  const propres: PieceAEnvoyer[] = []
  for (const piece of pieces) {
    if (
      !estObjet(piece) ||
      typeof piece.nom !== 'string' ||
      typeof piece.typeMime !== 'string' ||
      !(piece.contenu instanceof Uint8Array)
    ) {
      return { valide: false, erreur: 'Une pièce jointe est illisible.' }
    }
    const nom = nomPropre(piece.nom)
    if (nom === '') return { valide: false, erreur: "Une pièce jointe n'a pas de nom." }
    if (piece.contenu.byteLength === 0) {
      return { valide: false, erreur: `Le fichier « ${nom} » est vide.` }
    }
    if (piece.contenu.byteLength > TAILLE_MAX_PIECE_OCTETS) {
      return {
        valide: false,
        erreur: `Le fichier « ${nom} » dépasse ${TAILLE_MAX_LISIBLE_MO} Mo.`
      }
    }
    propres.push({ nom, typeMime: typeMimePropre(piece.typeMime), contenu: piece.contenu })
  }
  return { valide: true, pieces: propres }
}

/** Nom du fichier rangé dans le dossier des pièces : l'identifiant de la pièce et l'extension
 *  du nom donné, nettoyée. Jamais le nom donné lui-même, qui pourrait sortir du dossier
 *  (`..\..\x`) ou porter un nom réservé de Windows. L'extension reste : l'outil de lecture de
 *  l'agent reconnaît une image ou un PDF par elle. */
export function nomDeFichierPiece(piece: Pick<PieceJointe, 'id' | 'nom'>): string {
  const extension = EXTENSION.exec(piece.nom.toLowerCase().replace(/[. ]+$/, ''))
  return extension ? `${piece.id}.${extension[1]}` : piece.id
}

/** Une pièce telle que l'agent la voit : son nom, son type et où la lire. */
export interface PieceLisible {
  nom: string
  typeMime: string
  chemin: string
}

/** Liste des pièces à lire, ajoutée au texte que reçoit l'agent. Vide sans pièce. */
export function listePiecesPourLAgent(pieces: readonly PieceLisible[]): string {
  if (pieces.length === 0) return ''
  return [
    "Pièces jointes (fichiers donnés par l'utilisateur ; lis-les avec ton outil de lecture, au chemin indiqué) :",
    ...pieces.map((piece) => `- « ${piece.nom} » (${piece.typeMime}) : ${piece.chemin}`)
  ].join('\n')
}

/** Le texte d'un message suivi de la liste de ses pièces : ce que l'agent reçoit. */
export function texteAvecPieces(texte: string, pieces: readonly PieceLisible[]): string {
  return [texte.trim(), listePiecesPourLAgent(pieces)]
    .filter((partie) => partie !== '')
    .join('\n\n')
}
