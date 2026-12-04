import { resolve } from 'path'
import type { Projet } from '@shared/contrat'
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

export function enregistrerProjets(projets: Projet[]): void {
  ecrireJson(fichierProjets(), projets)
}

/** Clé de comparaison de deux chemins de dossier : Windows ignore la casse des chemins. */
export function cleDeDossier(chemin: string): string {
  return resolve(chemin).toLowerCase()
}
