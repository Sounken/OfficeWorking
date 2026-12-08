import type { Auteur, Evenement, TypeFil } from '@shared/contrat'

// Règles des notifications Windows, sans Electron : elles se testent seules.
//
// Un texte de notification est lu à l'écran du poste, parfois verrouillé ou partagé : il reste
// neutre. Il dit qu'il se passe quelque chose et quel agent est concerné, jamais ce qui s'est
// dit ni sur quel projet (secret professionnel).

export const TEXTE_ACCORD_ATTENDU = 'Un accord est attendu'
export const TEXTE_SEUIL_CONSOMMATION = 'Limite des 5 heures : seuil atteint'

/** Ce que les règles ont besoin de savoir du moteur, injecté pour les tester sans lui. */
export interface ContexteNotification {
  nomAgent(agentId: string): string | undefined
  /** Auteur du message d'un fil, `undefined` s'il est inconnu. */
  auteurDuMessage(filId: string, messageId: string): Auteur | undefined
  typeDuFil(filId: string): TypeFil | undefined
  /** Vrai si une mission en cours se mène dans ce fil. */
  missionEnCoursDansLeFil(filId: string): boolean
}

function avecAgent(texte: string, nom: string | undefined): string {
  return nom ? `${texte} — ${nom}` : texte
}

/** Le texte à notifier pour cet événement, ou `null` s'il n'y a rien à dire.
 *
 *  - Un accord demandé : toujours, un agent est bloqué tant que l'utilisateur ne répond pas.
 *  - Une mission livrée ou en échec. Une mission arrêtée par l'utilisateur, non : il le sait.
 *  - Un tour terminé dans un fil direct. Pas dans un salon (une prise de parole par agent
 *    noierait l'utilisateur), pas pour le tour qui mène une mission (c'est la mission qui
 *    prévient, une seule fois). */
export function texteNotification(
  evenement: Evenement,
  contexte: ContexteNotification
): string | null {
  switch (evenement.type) {
    case 'accord_demande':
      return TEXTE_ACCORD_ATTENDU
    case 'mission_modifiee': {
      const { etat, agentId } = evenement.mission
      if (etat === 'livree') return avecAgent('Mission terminée', contexte.nomAgent(agentId))
      if (etat === 'echouee') return avecAgent('Mission en échec', contexte.nomAgent(agentId))
      return null
    }
    case 'message_termine': {
      if (evenement.etat !== 'termine') return null
      if (contexte.typeDuFil(evenement.filId) !== 'direct') return null
      if (contexte.missionEnCoursDansLeFil(evenement.filId)) return null
      const auteur = contexte.auteurDuMessage(evenement.filId, evenement.messageId)
      if (auteur?.type !== 'agent') return null
      return avecAgent('Tour terminé', contexte.nomAgent(auteur.agentId))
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
