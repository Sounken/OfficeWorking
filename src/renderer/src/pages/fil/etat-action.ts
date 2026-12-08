import { Ban, Check, LoaderCircle, TriangleAlert, type LucideIcon } from 'lucide-react'
import type { Action, EtatAction } from '@shared/contrat'

export type ActionCommande = Action & { commande: NonNullable<Action['commande']> }

/** Commande Bash ou PowerShell avec son détail ; une action d'un fil écrit avant n'en a pas. */
export function estCommande(action: Action): action is ActionCommande {
  return action.commande !== undefined
}

// L'état se lit à la forme de l'icône et, pour un échec, à un mot : jamais à la couleur seule.
export const PRESENTATION_ETAT: Record<
  EtatAction,
  { icone: LucideIcon; mot: string | null; classes: string }
> = {
  en_cours: {
    icone: LoaderCircle,
    mot: null,
    classes: 'text-texte-doux motion-safe:animate-spin'
  },
  faite: { icone: Check, mot: null, classes: 'text-texte-pale' },
  refusee: { icone: Ban, mot: 'refusée', classes: 'text-attention-texte' },
  en_erreur: { icone: TriangleAlert, mot: 'en erreur', classes: 'text-danger-texte' }
}
