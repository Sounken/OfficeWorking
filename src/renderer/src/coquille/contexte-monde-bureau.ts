import { createContext, type RefObject } from 'react'
import type { Monde } from '@renderer/bureau/simulation'

/** La simulation du bureau, gardée par la coquille : passer de la page à l'incrustation
 *  laisse chaque personnage où il en était, au lieu de le renvoyer à son poste.
 *  Seul dans son fichier : le rechargement à chaud d'un fichier qui le déclare le recrée, et
 *  l'incrustation ne trouverait plus celui que fournit la coquille. */
export const ContexteMondeBureau = createContext<RefObject<Monde> | null>(null)
