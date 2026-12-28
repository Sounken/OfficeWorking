import { mkdirSync } from 'fs'
import { resolve } from 'path'
import { PROJET_TRANSVERSE_ID, type Fil, type Projet } from '@shared/contrat'
import { cheminDonnees, ecrireJson, lireJson } from '../noyau/stockage'

// La liste des projets importés, à part du service : les fils lisent un projet ici sans
// dépendre de `projets.ts`, qui lui-même supprime les fils d'un projet retiré.

function fichierProjets(): string {
  return cheminDonnees('projets.json')
}

export function listerProjets(): Projet[] {
  return lireJson<Projet[]>(fichierProjets(), [])
}

export function projetParId(projetId: string): Projet | undefined {
  return listerProjets().find((projet) => projet.id === projetId)
}

/** Le projet où se mène le tour d'un fil. Celui du fil transverse n'est pas dans la liste : son
 *  dossier de travail, vide, ne fait pencher l'agent vers aucun projet. */
export function projetDuFil(fil: Pick<Fil, 'projetId' | 'creeLe'>): Projet | undefined {
  if (fil.projetId !== PROJET_TRANSVERSE_ID) return projetParId(fil.projetId)
  const chemin = cheminDonnees('transverse')
  mkdirSync(chemin, { recursive: true })
  return { id: PROJET_TRANSVERSE_ID, nom: 'Tous les projets', chemin, ajouteLe: fil.creeLe }
}

export function enregistrerProjets(projets: Projet[]): void {
  ecrireJson(fichierProjets(), projets)
}

/** Clé de comparaison de deux chemins de dossier : Windows ignore la casse des chemins. */
export function cleDeDossier(chemin: string): string {
  return resolve(chemin).toLowerCase()
}
