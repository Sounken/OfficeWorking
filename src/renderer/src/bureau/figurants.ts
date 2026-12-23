import type { Agent } from '@shared/contrat'
import { identifiantDepuisPrenom } from '@shared/identifiant-agent'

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
