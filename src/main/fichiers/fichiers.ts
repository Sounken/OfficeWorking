import { app } from 'electron'
import type { Api, ResultatImage } from '@shared/contrat'
import { projetParId } from '../projets/registre'
import { chercherFichiers, lireFichier, listerDossier } from './arborescence'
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

export const serviceFichiers: Api['fichiers'] = {
  lireImage: image,
  async dossier(projetId, chemin) {
    return listerDossier(racineDu(projetId), chemin)
  },
  async lire(projetId, chemin) {
    return lireFichier(racineDu(projetId), chemin, image)
  },
  async chercher(projetId, texte) {
    return chercherFichiers(racineDu(projetId), texte)
  }
}
