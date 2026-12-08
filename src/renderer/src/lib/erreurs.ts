// Electron enrobe le message d'une promesse rejetée par le moteur :
// « Error invoking remote method 'fils:envoyer': Error: Le projet est introuvable. »
// Seule la dernière phrase s'adresse à l'utilisateur. Le nom de la classe d'erreur, anglais
// (`TypeError:`) ou du moteur (`ErreurConnexion:`), est retiré avec l'enrobage.
const ENROBAGE_ELECTRON =
  /^Error invoking remote method '[^']*': (?:[A-Za-z]*(?:Error|Erreur)[A-Za-z]*: )?/

const MESSAGE_INCONNU = "L'opération n'a pas abouti."

// « window.bureau.equipe.aComposer is not a function » : l'interface appelle ce que la passerelle
// chargée n'offre pas encore.
const APPEL_INCONNU_DU_MOTEUR = /window\.bureau\.[\w.]+ is not a function/

/** Vrai si l'erreur vient d'un moteur plus ancien que l'interface : en développement, quand le
 *  code change pendant que l'application tourne, l'interface se recharge seule mais pas le
 *  moteur ni la passerelle. Recharger la fenêtre n'y fait rien ; relancer l'application, si. */
export function moteurEnRetard(erreur: unknown): boolean {
  return erreur instanceof Error && APPEL_INCONNU_DU_MOTEUR.test(erreur.message)
}

export const CONSEIL_MOTEUR_EN_RETARD =
  "Le moteur de l'application est plus ancien que l'interface : le code a changé pendant qu'elle " +
  "tournait. Fermez l'application et relancez-la (npm run dev)."

/** Le message d'une erreur du moteur, tel qu'il peut s'afficher. */
export function messageErreur(erreur: unknown): string {
  if (!(erreur instanceof Error)) return MESSAGE_INCONNU
  return erreur.message.replace(ENROBAGE_ELECTRON, '').trim() || MESSAGE_INCONNU
}
