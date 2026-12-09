import type { Dispatch } from 'react'
import type {
  Agent,
  Fil,
  PieceAEnvoyer,
  Projet,
  Reglages,
  ReponseAccord,
  ReponseQuestion
} from '@shared/contrat'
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
  /** (Re)charge le canal d'un projet ; la suite arrive par les événements. */
  chargerCanal(projetId: string): Promise<void>
  /** Un refus de règle lève une erreur en une phrase. */
  posterDansLeCanal(projetId: string, texte: string, citeId?: string): Promise<void>
  /** Pose la réaction de l'utilisateur, ou la retire si elle y est déjà. */
  reagirDansLeCanal(projetId: string, messageId: string, emoji: string): Promise<void>
  /** Sans chemin, ouvre le choix d'un dossier ; rend `null` si l'utilisateur annule. */
  importerProjet(chemin?: string): Promise<Projet | null>
  retirerProjet(projetId: string): Promise<void>
  creerFilDirect(projetId: string, agentId: string, sessionClaudeId?: string): Promise<Fil>
  creerSalon(
    projetId: string,
    titre: string,
    participants: string[],
    budgetTours: number
  ): Promise<Fil>
  supprimerFil(filId: string): Promise<void>
  /** Un titre refusé lève une erreur en une phrase. */
  renommerFil(filId: string, titre: string): Promise<Fil>
  /** `maintenant` : pendant un tour, le message est remis à l'agent au lieu d'aller en file. */
  envoyer(
    filId: string,
    texte: string,
    pieces?: PieceAEnvoyer[],
    maintenant?: boolean
  ): Promise<void>
  /** Répond au questionnaire d'un message du chef ; la suite arrive par les événements du fil.
   *  Un refus de règle lève une erreur en une phrase. */
  repondreQuestionnaire(
    filId: string,
    questionnaireId: string,
    reponses: ReponseQuestion[]
  ): Promise<void>
  interrompre(filId: string): Promise<void>
  /** Commande `/clear` : la session de l'agent est oubliée, sans tour d'agent. */
  viderContexte(filId: string): Promise<void>
  /** Retire un message en attente avant son départ. */
  retirerDeLaFile(filId: string, messageId: string): Promise<void>
  /** Envoie le premier message d'une file en pause. */
  reprendreLaFile(filId: string): Promise<void>
  /** Remet un message en file à l'agent pendant son tour, ou le fait partir sans tour en cours. */
  envoyerMaintenant(filId: string, messageId: string): Promise<void>
  interrompreMission(missionId: string): Promise<void>
  repondreAccord(demandeId: string, reponse: ReponseAccord): Promise<void>
  /** Crée l'agent si son identifiant est inconnu, le modifie sinon. */
  enregistrerAgent(agent: Agent): Promise<Agent>
  supprimerAgent(agentId: string): Promise<void>
  ecrireReglages(reglages: Reglages): Promise<Reglages>
  /** Cherche une nouvelle version tout de suite ; l'état suit par les événements. */
  rechercherMiseAJour(): Promise<void>
  /** Ferme l'application et installe la version téléchargée. */
  installerMiseAJour(): Promise<void>
  /** Écarte l'alerte de boucle d'un fil : pastille et bandeau disparaissent. Rien côté moteur. */
  ecarterAlerteBoucle(filId: string): void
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

    async chargerCanal(projetId) {
      envoyer({
        type: 'canal_charge',
        projetId,
        messages: await window.bureau.canal.lire(projetId)
      })
    },
    // Le canal suit par l'événement `canal_modifie`.
    posterDansLeCanal: (projetId, texte, citeId) =>
      window.bureau.canal.poster(projetId, texte, citeId),
    reagirDansLeCanal: (projetId, messageId, emoji) =>
      window.bureau.canal.reagir(projetId, messageId, emoji),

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

    async creerSalon(projetId, titre, participants, budgetTours) {
      const fil = await window.bureau.fils.creerSalon(projetId, titre, participants, budgetTours)
      envoyer({ type: 'fil_enregistre', fil })
      return fil
    },

    async supprimerFil(filId) {
      await window.bureau.fils.supprimer(filId)
      envoyer({ type: 'fil_retire', filId })
    },

    async renommerFil(filId, titre) {
      const fil = await window.bureau.fils.renommer(filId, titre)
      envoyer({ type: 'fil_enregistre', fil })
      return fil
    },

    envoyer: (filId, texte, pieces, maintenant) =>
      window.bureau.fils.envoyer(filId, texte, pieces, maintenant),
    repondreQuestionnaire: (filId, questionnaireId, reponses) =>
      window.bureau.fils.repondreQuestionnaire(filId, questionnaireId, reponses),
    interrompre: (filId) => window.bureau.fils.interrompre(filId),
    viderContexte: (filId) => window.bureau.fils.viderContexte(filId),
    // La file suit par l'événement `file_modifiee`.
    retirerDeLaFile: (filId, messageId) => window.bureau.fils.retirerDeLaFile(filId, messageId),
    reprendreLaFile: (filId) => window.bureau.fils.reprendreLaFile(filId),
    envoyerMaintenant: (filId, messageId) => window.bureau.fils.envoyerMaintenant(filId, messageId),

    // Missions, accords et équipe : l'état suit par les événements du moteur.
    interrompreMission: (missionId) => window.bureau.missions.interrompre(missionId),
    repondreAccord: (demandeId, reponse) => window.bureau.accords.repondre(demandeId, reponse),
    enregistrerAgent: (agent) => window.bureau.equipe.enregistrer(agent),
    supprimerAgent: (agentId) => window.bureau.equipe.supprimer(agentId),
    rechercherMiseAJour: () => window.bureau.miseAJour.rechercher(),
    installerMiseAJour: () => window.bureau.miseAJour.installer(),
    ecarterAlerteBoucle: (filId) => envoyer({ type: 'alerte_boucle_vue', filId }),

    async ecrireReglages(reglages) {
      const enregistres = await window.bureau.reglages.ecrire(reglages)
      envoyer({ type: 'reglages_enregistres', reglages: enregistres })
      return enregistres
    }
  }
}
