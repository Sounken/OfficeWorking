import { app } from 'electron'
import type { Api } from '@shared/contrat'
import { lireImage } from './image'

export const serviceFichiers: Api['fichiers'] = {
  async lireImage(chemin) {
    return lireImage(chemin, {
      chemin: app.getPath('userData'),
      appData: app.getPath('appData'),
      home: app.getPath('home')
    })
  }
}
