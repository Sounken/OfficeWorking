// Electron enrobe le message d'une promesse rejetée par le moteur :
// « Error invoking remote method 'fils:envoyer': Error: Le projet est introuvable. »
// Seule la dernière phrase s'adresse à l'utilisateur. Le nom de la classe d'erreur, anglais
// (`TypeError:`) ou du moteur (`ErreurConnexion:`), est retiré avec l'enrobage.
const ENROBAGE_ELECTRON =
  /^Error invoking remote method '[^']*': (?:[A-Za-z]*(?:Error|Erreur)[A-Za-z]*: )?/

const MESSAGE_INCONNU = "L'opération n'a pas abouti."

/** Le message d'une erreur du moteur, tel qu'il peut s'afficher. */
export function messageErreur(erreur: unknown): string {
  if (!(erreur instanceof Error)) return MESSAGE_INCONNU
  return erreur.message.replace(ENROBAGE_ELECTRON, '').trim() || MESSAGE_INCONNU
}
