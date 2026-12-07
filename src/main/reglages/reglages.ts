import { userInfo } from 'os'
import type { Api, Reglages } from '@shared/contrat'
import { cheminDonnees, ecrireJson, lireJson } from '../noyau/stockage'
import { erreurReglages } from './bornes'
import { appliquerTheme } from './theme'

const REGLAGES_PAR_DEFAUT: Reglages = {
  theme: 'systeme',
  nomUtilisateur: userInfo().username,
  modeAccord: 'tout_sauf_sensible',
  budgetToursParDefaut: 8,
  plafondLignesLecture: 200
}

function fichierReglages(): string {
  return cheminDonnees('reglages.json')
}

/** Un réglage absent du fichier (ajouté dans une version plus récente) prend sa valeur par défaut. */
export function lireReglages(): Reglages {
  return { ...REGLAGES_PAR_DEFAUT, ...lireJson<Partial<Reglages>>(fichierReglages(), {}) }
}

export const serviceReglages: Api['reglages'] = {
  async lire() {
    return lireReglages()
  },

  async ecrire(reglages) {
    const erreur = erreurReglages(reglages)
    if (erreur) throw new Error(erreur)
    // Seules les clés connues sont écrites : la fenêtre ne peut rien glisser d'autre dans le fichier.
    const retenus: Reglages = {
      theme: reglages.theme,
      nomUtilisateur: reglages.nomUtilisateur.trim(),
      modeAccord: reglages.modeAccord,
      budgetToursParDefaut: reglages.budgetToursParDefaut,
      plafondLignesLecture: reglages.plafondLignesLecture
    }
    ecrireJson(fichierReglages(), retenus)
    appliquerTheme(retenus.theme)
    return retenus
  }
}
