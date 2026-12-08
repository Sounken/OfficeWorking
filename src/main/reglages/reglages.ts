import { userInfo } from 'os'
import { SEUIL_ALERTE_PAR_DEFAUT } from '@shared/alerte-consommation'
import type { Api, Reglages } from '@shared/contrat'
import { cheminDonnees, ecrireJson, lireJsonTolerant } from '../noyau/stockage'
import { erreurReglages, reglagesRetenus } from './bornes'
import { appliquerTheme } from './theme'

const REGLAGES_PAR_DEFAUT: Reglages = {
  theme: 'systeme',
  nomUtilisateur: userInfo().username,
  modeAccord: 'automatique',
  budgetToursParDefaut: 8,
  plafondLignesLecture: 200,
  alerteConsommationActive: true,
  alerteConsommationSeuil: SEUIL_ALERTE_PAR_DEFAUT,
  notificationsActives: true
}

function fichierReglages(): string {
  return cheminDonnees('reglages.json')
}

/** Un réglage absent du fichier (ajouté dans une version plus récente) ou invalide prend sa
 *  valeur par défaut. Un fichier illisible est gardé à côté (`.illisible`) : le démarrage, qui lit
 *  le thème avant d'ouvrir la fenêtre, ne doit pas s'arrêter là. */
export function lireReglages(): Reglages {
  const lecture = lireJsonTolerant<unknown>(fichierReglages(), {})
  return reglagesRetenus(lecture.valeur, REGLAGES_PAR_DEFAUT)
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
      plafondLignesLecture: reglages.plafondLignesLecture,
      alerteConsommationActive: reglages.alerteConsommationActive,
      alerteConsommationSeuil: reglages.alerteConsommationSeuil,
      notificationsActives: reglages.notificationsActives
    }
    ecrireJson(fichierReglages(), retenus)
    appliquerTheme(retenus.theme)
    return retenus
  }
}
