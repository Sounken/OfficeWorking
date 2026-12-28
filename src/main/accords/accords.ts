import { randomUUID } from 'node:crypto'
import type { Api, ReponseAccord } from '@shared/contrat'
import { occuper } from '../equipe/etats'
import { diffuser } from '../noyau/diffusion'
import { lireReglages } from '../reglages/reglages'
import { creerRegistreAccords, type ContexteAccord, type ObjetAccord } from './attente'
import { suiteSelonLeMode } from './mode'

export type { ContexteAccord, ObjetAccord } from './attente'

const registre = creerRegistreAccords({
  diffuser,
  occuperAgent(agentId, filId, detail) {
    const occupation = occuper(agentId, 'attend_accord', filId, detail)
    return () => occupation.liberer()
  },
  nouvelIdentifiant: randomUUID,
  maintenant: () => new Date()
})

/** Crée la demande, la diffuse (`accord_demande`), met l'agent en `attend_accord` le temps de
 *  l'attente, et rend la réponse. Un signal annulé vaut refus. En mode automatique, l'action
 *  part sans demande. */
export async function demanderAccord(
  contexte: ContexteAccord,
  objet: ObjetAccord,
  signal: AbortSignal
): Promise<ReponseAccord> {
  if (suiteSelonLeMode(lireReglages().modeAccord) === 'partir') return 'autoriser'
  return registre.demander(contexte, objet, signal)
}

/** Comme `demanderAccord`, mais l'utilisateur répond toujours, même en mode automatique : une
 *  commande sur un serveur ne part jamais sans lui. */
export function demanderAccordToujours(
  contexte: ContexteAccord,
  objet: ObjetAccord,
  signal: AbortSignal
): Promise<ReponseAccord> {
  return registre.demander(contexte, objet, signal)
}

export const serviceAccords: Api['accords'] = {
  enAttente: async () => registre.enAttente(),
  repondre: async (demandeId, reponse) => registre.repondre(demandeId, reponse)
}
