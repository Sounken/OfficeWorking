import type { Agent } from '@shared/contrat'
import { identifiantDepuisPrenom } from '@shared/identifiant-agent'
import type { Echange } from './simulation'

// Ceux qui habitent le bureau sans être des agents : l'équipe est passée de onze à cinq le
// 23/12/2026, et le bureau ne devait pas se vider. Un figurant vit sa vie comme un agent libre,
// mais ne reçoit ni fil ni mission, et ne se clique pas.

export type Occupant = Pick<Agent, 'id' | 'nom' | 'role' | 'teinte' | 'estChef'>

const FIGURANTS: readonly Occupant[] = [
  { id: 'andy', nom: 'Andy', role: 'Relecteur de code', teinte: 'bordeaux', estChef: false },
  { id: 'dwight', nom: 'Dwight', role: 'RSSI', teinte: 'corail', estChef: false },
  { id: 'kelly', nom: 'Kelly', role: 'Rédactrice', teinte: 'ardoise', estChef: false },
  { id: 'kevin', nom: 'Kevin', role: 'Spécialiste SQL Server', teinte: 'violet', estChef: false },
  { id: 'pam', nom: 'Pam', role: "Designer d'interface", teinte: 'rose', estChef: false },
  { id: 'tom', nom: 'Tom', role: 'Testeur', teinte: 'ambre', estChef: false }
]

/** Les figurants à ajouter à cette équipe : pas celui dont un agent porte déjà le prénom, et
 *  jamais plus que de postes restés libres, car les agents passent d'abord. */
export function figurantsPour(
  equipe: readonly Pick<Agent, 'id' | 'nom'>[],
  postes: number
): readonly Occupant[] {
  const pris = new Set(equipe.flatMap((a) => [a.id, identifiantDepuisPrenom(a.nom)]))
  return FIGURANTS.filter((f) => !pris.has(f.id)).slice(0, Math.max(0, postes - equipe.length))
}

/** Agents et figurants, le chef d'abord puis par prénom : c'est l'ordre qui assoit Dwight et Jim
 *  face à face, et Ryan au bout (`attribution.ts`). */
export function occupantsDuBureau(
  equipe: readonly Occupant[],
  figurants: readonly Occupant[]
): readonly Occupant[] {
  return [...equipe, ...figurants].sort(
    (a, b) => Number(b.estChef) - Number(a.estChef) || a.nom.localeCompare(b.nom, 'fr')
  )
}

/** Les échanges entre agents de l'équipe : la mission ou le fil d'un agent supprimé ne fait pas
 *  parler le figurant qui a pris sa place. */
export function echangesDeLEquipe(
  echanges: readonly Echange[],
  equipe: readonly Pick<Agent, 'id'>[]
): readonly Echange[] {
  const agents = new Set(equipe.map((a) => a.id))
  return echanges.filter(
    ({ de, vers }) => agents.has(de) && (vers === 'utilisateur' || agents.has(vers.agentId))
  )
}
