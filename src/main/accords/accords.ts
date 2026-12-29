import { randomUUID } from 'node:crypto'
import type { Api, DemandeAccord, ReponseAccord } from '@shared/contrat'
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
 *  part sans demande, sauf une commande sur un serveur et un site à visiter (`mode.ts`). */
export async function demanderAccord(
  contexte: ContexteAccord,
  objet: ObjetAccord,
  signal: AbortSignal
): Promise<ReponseAccord> {
  if (suiteSelonLeMode(lireReglages().modeAccord, objet.motif) === 'partir') return 'autoriser'
  return registre.demander(contexte, objet, signal)
}

export function demandesEnAttente(): DemandeAccord[] {
  return registre.enAttente()
}

export const serviceAccords: Api['accords'] = {
  enAttente: async () => demandesEnAttente(),
  repondre: async (demandeId, reponse) => registre.repondre(demandeId, reponse)
}
