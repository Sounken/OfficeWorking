import type { McpSdkServerConfigWithInstance } from '@anthropic-ai/claude-agent-sdk'
import type { Agent, Projet } from '@shared/contrat'

export interface ContexteOutils {
  agent: Agent
  projet: Projet
  filId: string | null
}

/** Outils de l'application offerts à un agent pour un tour de travail. */
export function outilsDuTour(
  _contexte: ContexteOutils
): Record<string, McpSdkServerConfigWithInstance> {
  return {}
}
