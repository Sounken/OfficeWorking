import type { Api, ResultatTestServeur } from '@shared/contrat'
import {
  dechiffrerMotDePasse,
  enregistrerServeur,
  listerServeurs,
  reconnaitreEmpreinte,
  supprimerServeur,
  trouverServeur
} from './coffre'
import { ErreurEmpreinte, ErreurServeur } from './erreurs'
import { journalDesCommandes } from './journal'
import { essayerSession } from './ssh'
import { fermerTerminalDistant, ouvrirTerminalDistant, terminauxDistants } from './terminaux'

export const serviceServeurs: Api['serveurs'] = {
  lister: async () => listerServeurs(),
  enregistrer: async (saisie) => enregistrerServeur(saisie),
  supprimer: async (serveurId) => supprimerServeur(serveurId),
  tester: testerServeur,
  reconnaitre: async (serveurId, empreinte) => reconnaitreEmpreinte(serveurId, empreinte),
  journal: async () => journalDesCommandes.dernieres(),
  ouvrirTerminal: ouvrirTerminalDistant,
  terminaux: async () => terminauxDistants(),
  fermerTerminal: fermerTerminalDistant
}

/** Ouvre une session et la referme : rien n'est lancé sur le serveur. */
async function testerServeur(serveurId: string, compteId: string): Promise<ResultatTestServeur> {
  const serveur = trouverServeur(serveurId)
  const compte = serveur?.comptes.find((c) => c.id === compteId)
  if (serveur === null || compte === undefined) {
    return {
      reussi: false,
      message: "Le compte du serveur n'existe plus.",
      empreinteAReconnaitre: null
    }
  }
  try {
    await essayerSession(serveur, {
      utilisateur: compte.utilisateur,
      motDePasse: dechiffrerMotDePasse(serveur.id, compte.id)
    })
    return {
      reussi: true,
      message: `Le serveur accepte le compte « ${compte.utilisateur} ».`,
      empreinteAReconnaitre: null
    }
  } catch (erreur) {
    if (!(erreur instanceof ErreurServeur)) throw erreur
    return {
      reussi: false,
      message: erreur.message,
      empreinteAReconnaitre: erreur instanceof ErreurEmpreinte ? erreur.empreinte : null
    }
  }
}
