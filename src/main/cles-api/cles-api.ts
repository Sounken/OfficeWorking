import type { Api } from '@shared/contrat'
import { essayerCle } from './appel'
import { changerEcriture, enregistrerCle, listerCles, supprimerCle } from './coffre'

export const serviceClesApi: Api['clesApi'] = {
  lister: async () => listerCles(),
  enregistrer: async (saisie) => enregistrerCle(saisie),
  changerEcriture: async (cleId, ecriture) => changerEcriture(cleId, ecriture),
  supprimer: async (cleId) => supprimerCle(cleId),
  essayer: essayerCle
}
