import type { PieceEnAttente } from './pieces-en-attente'

// Pièces jointes en attente de chaque fil, gardées en mémoire de la fenêtre : un fichier ne tient
// pas dans le stockage de session comme le texte du brouillon (`lib/brouillons.ts`). Elles
// survivent au changement de fil, pas au rechargement de la fenêtre.
const parFil = new Map<string, readonly PieceEnAttente[]>()

export function lirePiecesEnAttente(filId: string): PieceEnAttente[] {
  return [...(parFil.get(filId) ?? [])]
}

export function ecrirePiecesEnAttente(filId: string, pieces: readonly PieceEnAttente[]): void {
  if (pieces.length > 0) parFil.set(filId, [...pieces])
  else parFil.delete(filId)
}

/** Retire de la mémoire du fil les pièces parties : le fil a pu être quitté pendant l'envoi,
 *  et la liste affichée n'est plus là pour s'en charger. */
export function retirerPiecesEnvoyees(filId: string, envoyees: readonly PieceEnAttente[]): void {
  ecrirePiecesEnAttente(
    filId,
    lirePiecesEnAttente(filId).filter((piece) => !envoyees.includes(piece))
  )
}
