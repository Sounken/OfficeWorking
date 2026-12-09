import { randomUUID } from 'crypto'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { join } from 'path'
import type { PieceAEnvoyer, PieceJointe } from '@shared/contrat'
import { cheminDonnees } from '../noyau/stockage'
import { nomDeFichierPiece, type PieceLisible } from './regles-pieces'

// Les pièces jointes d'un fil vivent dans un dossier à lui, hors du projet : `pieces/<fil>/`.
// L'agent les y lit ; ce dossier est le seul, hors du projet, qu'il lise sans demander.

/** Dossier des pièces du fil. Il n'existe qu'une fois une pièce reçue. */
export function dossierDesPieces(filId: string): string {
  return cheminDonnees('pieces', filId)
}

function cheminPiece(filId: string, piece: Pick<PieceJointe, 'id' | 'nom'>): string {
  return join(dossierDesPieces(filId), nomDeFichierPiece(piece))
}

/** Les pièces vues par l'agent : nom, type et chemin absolu du fichier. */
export function piecesLisibles(filId: string, pieces: readonly PieceJointe[]): PieceLisible[] {
  return pieces.map((piece) => ({
    nom: piece.nom,
    typeMime: piece.typeMime,
    chemin: cheminPiece(filId, piece)
  }))
}

/** Dossiers de pièces que l'agent d'un tour peut lire : ceux des fils donnés qui en ont reçu. */
export function dossiersDePiecesExistants(filIds: readonly string[]): string[] {
  return [...new Set(filIds)].map(dossierDesPieces).filter((dossier) => existsSync(dossier))
}

/** Copie les pièces, déjà validées, dans le dossier du fil. Si une copie échoue, celles déjà
 *  faites sont retirées : aucun message ne les citera. */
export function enregistrerPieces(filId: string, pieces: readonly PieceAEnvoyer[]): PieceJointe[] {
  const enregistrees: PieceJointe[] = []
  try {
    for (const { nom, typeMime, contenu } of pieces) {
      const piece: PieceJointe = { id: randomUUID(), nom, typeMime, taille: contenu.byteLength }
      // `cheminDonnees` crée le dossier du fil à la première pièce.
      const chemin = cheminDonnees('pieces', filId, nomDeFichierPiece(piece))
      // `wx` : jamais d'écrasement, même d'un fichier au nom imprévu.
      writeFileSync(chemin, contenu, { flag: 'wx' })
      enregistrees.push(piece)
    }
    return enregistrees
  } catch (erreur) {
    for (const piece of enregistrees) rmSync(cheminPiece(filId, piece), { force: true })
    throw erreur
  }
}

/** Retire des pièces rangées qu'aucun message du fil ne citera : remises à l'agent avec un
 *  message qu'il n'a pas lu, elles seront rangées de nouveau au départ de ce message. */
export function supprimerPieces(filId: string, pieces: readonly PieceJointe[]): void {
  for (const piece of pieces) rmSync(cheminPiece(filId, piece), { force: true })
}

/** Contenu d'une pièce du fil, que l'appelant a trouvée dans un message de ce fil. */
export function lireContenuPiece(filId: string, piece: PieceJointe): Uint8Array {
  const chemin = cheminPiece(filId, piece)
  if (!existsSync(chemin)) {
    throw new Error(`Le fichier « ${piece.nom} » n'est plus dans le dossier de l'application.`)
  }
  return readFileSync(chemin)
}

export function supprimerPiecesDuFil(filId: string): void {
  rmSync(dossierDesPieces(filId), { recursive: true, force: true })
}
