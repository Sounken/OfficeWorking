import type { Dispatch } from 'react'
import type { Fil, Projet } from '@shared/contrat'
import { messageErreur } from '@renderer/lib/erreurs'
import type { ActionMoteur } from './etat'

/** Les appels au moteur qui changent l'état partagé. Les lectures sans effet sur cet état
 *  (`projets.detecter`, `projets.sessionsClaude`…) passent directement par `window.bureau`.
 *  Créées une fois par fournisseur : leur identité est stable, on peut les citer dans les
 *  dépendances d'un effet. */
export interface ActionsMoteur {
  /** (Re)charge les messages d'un fil. Une réponse dépassée par une requête plus récente
   *  du même fil est ignorée. */
  chargerMessages(filId: string): Promise<void>
  /** Sans chemin, ouvre le choix d'un dossier ; rend `null` si l'utilisateur annule. */
  importerProjet(chemin?: string): Promise<Projet | null>
  retirerProjet(projetId: string): Promise<void>
  creerFilDirect(projetId: string, agentId: string, sessionClaudeId?: string): Promise<Fil>
  supprimerFil(filId: string): Promise<void>
  envoyer(filId: string, texte: string): Promise<void>
  interrompre(filId: string): Promise<void>
}

export function creerActions(envoyer: Dispatch<ActionMoteur>): ActionsMoteur {
  const dernieresRequetes = new Map<string, number>()
  let compteur = 0

  return {
    async chargerMessages(filId) {
      const jeton = ++compteur
      dernieresRequetes.set(filId, jeton)
      try {
        const messages = await window.bureau.fils.messages(filId)
        if (dernieresRequetes.get(filId) !== jeton) return
        envoyer({ type: 'messages_charges', filId, messages })
      } catch (erreur) {
        if (dernieresRequetes.get(filId) !== jeton) return
        envoyer({ type: 'messages_en_echec', filId, message: messageErreur(erreur) })
      }
    },

    async importerProjet(chemin) {
      const projet = await window.bureau.projets.importer(chemin)
      if (projet) envoyer({ type: 'projet_ajoute', projet })
      return projet
    },

    async retirerProjet(projetId) {
      await window.bureau.projets.retirer(projetId)
      envoyer({ type: 'projet_retire', projetId })
    },

    async creerFilDirect(projetId, agentId, sessionClaudeId) {
      const fil = await window.bureau.fils.creerDirect(projetId, agentId, sessionClaudeId)
      envoyer({ type: 'fil_enregistre', fil })
      return fil
    },

    async supprimerFil(filId) {
      await window.bureau.fils.supprimer(filId)
      envoyer({ type: 'fil_retire', filId })
    },

    envoyer: (filId, texte) => window.bureau.fils.envoyer(filId, texte),
    interrompre: (filId) => window.bureau.fils.interrompre(filId)
  }
}
