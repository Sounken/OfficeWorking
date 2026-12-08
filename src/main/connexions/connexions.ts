import type { Api, LectureBase, ResultatTest } from '@shared/contrat'
import { lireLignes } from '../noyau/stockage'
import {
  enregistrerConnexion,
  listerConnexions,
  supprimerConnexion,
  trouverConnexion
} from './coffre'
import { ErreurConnexion } from './erreurs'
import { cheminJournal } from './journal'
import { executerLecture } from './lecture'

/** Lectures montrées dans l'interface, les plus récentes d'abord. */
const LECTURES_AFFICHEES = 200
/** Passe par le même filtre et la même ouverture qu'une lecture d'agent. */
const REQUETE_DE_TEST = 'SELECT 1'

export const serviceConnexions: Api['connexions'] = {
  lister: async () => listerConnexions(),
  enregistrer: async (saisie) => enregistrerConnexion(saisie),
  supprimer: async (connexionId) => supprimerConnexion(connexionId),
  tester: testerConnexion,
  journal: async () => lireLignes<LectureBase>(cheminJournal()).slice(-LECTURES_AFFICHEES).reverse()
}

async function testerConnexion(connexionId: string): Promise<ResultatTest> {
  const connexion = trouverConnexion(connexionId)
  if (connexion === null) return { reussi: false, message: "La connexion n'existe plus." }

  try {
    await executerLecture(connexion, REQUETE_DE_TEST, 1)
    return { reussi: true, message: `La connexion « ${connexion.nom} » répond.` }
  } catch (erreur) {
    if (erreur instanceof ErreurConnexion) return { reussi: false, message: erreur.message }
    throw erreur
  }
}
