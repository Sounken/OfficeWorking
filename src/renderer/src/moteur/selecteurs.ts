import type { Agent, EtatAgent, Fil, Message } from '@shared/contrat'

const LIBRE: EtatAgent = { activite: 'libre', filId: null, detail: null }

export function agentParId(equipe: Agent[], agentId: string | undefined): Agent | undefined {
  return equipe.find((agent) => agent.id === agentId)
}

/** L'agent d'un fil direct ; pour un salon, son premier invité. */
export function agentDuFil(equipe: Agent[], fil: Fil): Agent | undefined {
  return agentParId(equipe, fil.participants[0])
}

export function etatDe(etats: Record<string, EtatAgent>, agentId: string | undefined): EtatAgent {
  return (agentId && etats[agentId]) || LIBRE
}

/** Vrai si l'agent est occupé dans ce fil précis (il peut l'être ailleurs). */
export function occupeDansLeFil(etat: EtatAgent, filId: string): boolean {
  return etat.activite !== 'libre' && etat.filId === filId
}

/** Un tour est en cours tant qu'une réponse s'écrit ou que l'agent est occupé dans le fil. */
export function tourEnCours(messages: Message[], etat: EtatAgent, filId: string): boolean {
  return occupeDansLeFil(etat, filId) || messages.some((message) => message.etat === 'en_cours')
}

/** Fils du plus récent au plus ancien. */
export function filsRecents(fils: Fil[]): Fil[] {
  return [...fils].sort((a, b) => b.modifieLe.localeCompare(a.modifieLe))
}
