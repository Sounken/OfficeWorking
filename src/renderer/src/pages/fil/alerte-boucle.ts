import type { AlerteBoucle, Message } from '@shared/contrat'

// L'alerte de boucle dans la page du fil. Fonctions pures.

const LONGUEUR_COMMANDE = 60

/** La commande sur une ligne, abrégée pour tenir dans le bandeau. */
export function commandeAbregee(commande: string, longueur = LONGUEUR_COMMANDE): string {
  const ligne = commande.replace(/\s+/g, ' ').trim()
  return ligne.length <= longueur ? ligne : `${ligne.slice(0, longueur - 1)}…`
}

/** Le message de l'application qui dit l'alerte dans le fil : le dernier qui cite la commande,
 *  publié au plus tôt un peu avant l'alerte. `undefined` s'il n'est pas (encore) chargé. */
export function messageDeLAlerte(
  messages: readonly Message[],
  alerte: AlerteBoucle
): Message | undefined {
  const depuis = Date.parse(alerte.date) - 10_000
  return messages.findLast(
    (message) =>
      message.auteur.type === 'application' &&
      message.texte.includes(alerte.commande) &&
      Date.parse(message.date) >= depuis
  )
}
