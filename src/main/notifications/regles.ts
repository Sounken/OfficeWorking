import type { Auteur, Evenement, TypeFil } from '@shared/contrat'

// Règles des notifications Windows, sans Electron : elles se testent seules.
//
// Un texte de notification est lu à l'écran du poste, parfois verrouillé ou partagé : il reste
// neutre. Il dit qu'il se passe quelque chose et, au plus, le prénom du chef d'équipe, jamais ce
// qui s'est dit ni sur quel projet (secret professionnel).
//
// Décision de Damien (08/12/2026) : on ne notifie plus le travail des agents, seulement ce qui
// l'attend lui. Le chef a besoin de lui, le chef a tout fini, un accord bloque un agent, le seuil
// de consommation est franchi. Une mission livrée ou en échec, ou le tour d'un autre agent, ne
// notifient plus : le chef en rend compte.

export const TEXTE_ACCORD_ATTENDU = 'Un accord est attendu'
export const TEXTE_SEUIL_CONSOMMATION = 'Limite des 5 heures : seuil atteint'

const CHEF_PAR_DEFAUT = "Le chef d'équipe"

/** Ce que les règles ont besoin de savoir du moteur, injecté pour les tester sans lui. */
export interface ContexteNotification {
  nomAgent(agentId: string): string | undefined
  estChef(agentId: string): boolean
  /** Auteur du message d'un fil, `undefined` s'il est inconnu. */
  auteurDuMessage(filId: string, messageId: string): Auteur | undefined
  /** Vrai si le message porte un questionnaire (outil `poser_questionnaire`). */
  porteUnQuestionnaire(filId: string, messageId: string): boolean
  typeDuFil(filId: string): TypeFil | undefined
  /** Missions en cours, tous projets confondus. */
  missionsActives(): number
  /** Tours en cours dans d'autres fils que celui-ci (directs ou salons, tous projets). */
  autresToursEnCours(filId: string): number
  /** Vrai si le fil va repartir seul : retour de mission ou message de l'utilisateur en file. */
  suiteEnAttente(filId: string): boolean
}

/** Le texte à notifier pour cet événement, ou `null` s'il n'y a rien à dire.
 *
 *  - Un accord demandé : toujours, un agent est bloqué tant que l'utilisateur ne répond pas.
 *  - Le tour du chef d'équipe se termine sur un questionnaire : « <chef> a besoin de toi »,
 *    même si des missions tournent encore.
 *  - Le tour du chef se termine dans un fil direct et plus rien ne travaille : aucune mission en
 *    cours, aucun autre tour, rien en attente de départ dans ce fil. « <chef> a terminé ».
 *  - Tout le reste se tait : missions, tours des autres agents, salons, tours interrompus ou en
 *    erreur (l'utilisateur les a arrêtés, ou le fil le montre).
 *
 *  Une question laissée en texte libre à la fin du tour n'est pas repérée : la consigne du chef
 *  lui fait poser ses décisions par le questionnaire, et un texte qui finit par « ? » ne dit pas
 *  sûrement qu'une réponse est attendue. Si plus rien ne travaille, « a terminé » part quand
 *  même. */
export function texteNotification(
  evenement: Evenement,
  contexte: ContexteNotification
): string | null {
  switch (evenement.type) {
    case 'accord_demande':
      return TEXTE_ACCORD_ATTENDU
    case 'message_termine': {
      if (evenement.etat !== 'termine') return null
      const { filId, messageId } = evenement
      if (contexte.typeDuFil(filId) !== 'direct') return null
      const auteur = contexte.auteurDuMessage(filId, messageId)
      if (auteur?.type !== 'agent' || !contexte.estChef(auteur.agentId)) return null
      const chef = contexte.nomAgent(auteur.agentId) ?? CHEF_PAR_DEFAUT
      if (contexte.porteUnQuestionnaire(filId, messageId)) return `${chef} a besoin de toi`
      if (contexte.missionsActives() > 0) return null
      if (contexte.autresToursEnCours(filId) > 0) return null
      if (contexte.suiteEnAttente(filId)) return null
      return `${chef} a terminé`
    }
    default:
      return null
  }
}

/** Notifier ou non : l'interrupteur des réglages est allumé, et la fenêtre n'a pas le focus
 *  (si elle l'a, l'utilisateur voit déjà l'écran). */
export function doitNotifier(situation: {
  notificationsActives: boolean
  fenetreAuFocus: boolean
}): boolean {
  return situation.notificationsActives && !situation.fenetreAuFocus
}
