import { app } from 'electron'
import type { Api, ResultatImage } from '@shared/contrat'
import { projetParId } from '../projets/registre'
import { chercherFichiers, enregistrerFichier, lireFichier, listerDossier } from './arborescence'
import { lireImage } from './image'

function image(chemin: string): Promise<ResultatImage> {
  return lireImage(chemin, {
    chemin: app.getPath('userData'),
    appData: app.getPath('appData'),
    home: app.getPath('home')
  })
}

function racineDu(projetId: string): string {
  const projet = projetParId(projetId)
  if (!projet) throw new Error('Projet inconnu.')
  return projet.chemin
}

let brouillons = 0

/** Les fichiers que l'utilisateur a modifiés sans les enregistrer. */
export const nombreDeBrouillons = (): number => brouillons

export const serviceFichiers: Api['fichiers'] = {
  lireImage: image,
  async dossier(projetId, chemin) {
    return listerDossier(racineDu(projetId), chemin)
  },
  async lire(projetId, chemin) {
    return lireFichier(racineDu(projetId), chemin, image)
  },
  async enregistrer(projetId, chemin, texte, version) {
    return { version: await enregistrerFichier(racineDu(projetId), chemin, texte, version) }
  },
  async noterBrouillons(nombre) {
    brouillons = nombre
  },
  async chercher(projetId, texte) {
    return chercherFichiers(racineDu(projetId), texte)
  }
}
