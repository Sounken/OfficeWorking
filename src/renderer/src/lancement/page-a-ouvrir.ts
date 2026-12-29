import type { EtatLancement } from '@shared/contrat'

/** Ce qui lance une interface web plutôt qu'une API. */
const INTERFACE = /\b(npm|npx|pnpm|yarn|vite|ng)\b/

/** L'adresse à montrer : celle de l'interface quand une API tourne à côté, sinon la première
 *  annoncée. `null` tant qu'aucune ne l'est. */
export function pageAOuvrir({ commandes, enCours }: EtatLancement): string | null {
  const annoncees = enCours.filter(({ adresse }) => adresse !== null)
  const interfaceWeb = annoncees.find(({ nom }) =>
    commandes.some((candidate) => candidate.nom === nom && INTERFACE.test(candidate.commande))
  )
  return (interfaceWeb ?? annoncees[0])?.adresse ?? null
}
