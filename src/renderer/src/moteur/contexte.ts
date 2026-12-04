import { createContext, useContext } from 'react'
import type { ActionsMoteur } from './actions'
import type { EtatMoteur } from './etat'

export interface Moteur extends EtatMoteur {
  actions: ActionsMoteur
  /** Relance le chargement initial après un échec. */
  recharger(): void
}

export const ContexteMoteur = createContext<Moteur | null>(null)

/** L'état partagé du moteur : équipe, états des agents, projets, fils, messages chargés,
 *  missions, demandes d'accord en attente et réglages. */
export function useMoteur(): Moteur {
  const moteur = useContext(ContexteMoteur)
  if (!moteur) throw new Error('useMoteur doit être appelé sous <FournisseurMoteur>.')
  return moteur
}
