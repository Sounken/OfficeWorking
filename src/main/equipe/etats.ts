import type { ActiviteAgent, EtatAgent } from '@shared/contrat'
import { diffuser } from '../noyau/diffusion'

// Un agent peut être pris à plusieurs endroits à la fois (deux fils, un fil et une mission) : son
// état affiché est celui de sa dernière occupation encore en cours, les autres suivent à part.

interface Occupation {
  activite: Exclude<ActiviteAgent, 'libre'>
  filId: string | null
  detail: string | null
}

const LIBRE: EtatAgent = { activite: 'libre', filId: null, detail: null }
const occupations = new Map<string, Occupation[]>()

export function etatDe(agentId: string): EtatAgent {
  const toutes = occupations.get(agentId) ?? []
  const enCours = toutes.at(-1)
  if (!enCours) return LIBRE
  const ailleurs = toutes
    .slice(0, -1)
    .flatMap(({ filId, activite }) => (filId === null ? [] : [{ filId, activite }]))
  return { ...enCours, ...(ailleurs.length > 0 ? { ailleurs } : {}) }
}

export function etatsDesAgents(agentIds: string[]): Record<string, EtatAgent> {
  return Object.fromEntries(agentIds.map((id) => [id, etatDe(id)]))
}

export interface OccupationEnCours {
  /** Change ce que l'agent fait en ce moment, pour la bulle du bureau. */
  preciser(detail: string | null): void
  liberer(): void
}

/** Marque l'agent occupé jusqu'à l'appel de `liberer`. */
export function occuper(
  agentId: string,
  activite: Exclude<ActiviteAgent, 'libre'>,
  filId: string | null,
  detail: string | null = null
): OccupationEnCours {
  const occupation: Occupation = { activite, filId, detail }
  occupations.set(agentId, [...(occupations.get(agentId) ?? []), occupation])
  const annoncer = (): void => diffuser({ type: 'etat_agent', agentId, etat: etatDe(agentId) })
  annoncer()
  return {
    preciser(nouveauDetail) {
      occupation.detail = nouveauDetail
      annoncer()
    },
    liberer() {
      occupations.set(
        agentId,
        (occupations.get(agentId) ?? []).filter((o) => o !== occupation)
      )
      annoncer()
    }
  }
}
