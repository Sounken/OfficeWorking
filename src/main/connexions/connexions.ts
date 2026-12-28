import type { Api, ResultatTest } from '@shared/contrat'
import {
  enregistrerConnexion,
  listerConnexions,
  supprimerConnexion,
  trouverConnexion
} from './coffre'
import { ErreurConnexion } from './erreurs'
import { journalDesLectures } from './journal'
import { executerLecture } from './lecture'

/** Passe par le même filtre et la même ouverture qu'une lecture d'agent. */
const REQUETE_DE_TEST = 'SELECT 1'

export const serviceConnexions: Api['connexions'] = {
  lister: async () => listerConnexions(),
  enregistrer: async (saisie) => enregistrerConnexion(saisie),
  supprimer: async (connexionId) => supprimerConnexion(connexionId),
  tester: testerConnexion,
  journal: async () => journalDesLectures.dernieres()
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
