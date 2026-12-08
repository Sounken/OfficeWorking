import {
  createSdkMcpServer,
  tool,
  type McpSdkServerConfigWithInstance
} from '@anthropic-ai/claude-agent-sdk'
import { z } from 'zod'
import type { AuteurCanal, Projet } from '@shared/contrat'
import { agentParId } from '../equipe/equipe'
import { lireCanal, posterDansLeCanal, reagirDansLeCanal } from './canal'
import { MESSAGES_LUS_PAR_UN_AGENT } from '@shared/regles-canal'

// Outils du canal pour un agent en séance de travail. Les descriptions restent d'une ligne :
// elles sont envoyées à chaque tour.

function reponse(
  texte: string,
  enErreur = false
): {
  content: { type: 'text'; text: string }[]
  isError?: true
} {
  return {
    content: [{ type: 'text', text: texte }],
    ...(enErreur ? { isError: true as const } : {})
  }
}

/** Une règle refusée revient à l'agent en une phrase ; une panne reste une exception. */
function repondre(action: () => string): ReturnType<typeof reponse> {
  try {
    return reponse(action())
  } catch (erreur) {
    if (erreur instanceof Error) return reponse(erreur.message, true)
    throw erreur
  }
}

export function serveurCanal(agentId: string, projet: Projet): McpSdkServerConfigWithInstance {
  const moi: AuteurCanal = { type: 'agent', agentId }

  function ligne(message: ReturnType<typeof lireCanal>[number]): string {
    const nom =
      message.auteur.type === 'agent'
        ? (agentParId(message.auteur.agentId)?.nom ?? message.auteur.agentId)
        : 'Utilisateur'
    const reactions = message.reactions.map((r) => `${r.emoji}${r.auteurs.length}`).join(' ')
    return `${message.id} ${nom} : ${message.texte}${reactions ? ` [${reactions}]` : ''}`
  }

  return createSdkMcpServer({
    name: 'canal',
    version: '1.0.0',
    alwaysLoad: true,
    tools: [
      tool(
        'canal_poster',
        'Message de 1-2 lignes (200 caractères) au canal du projet. repondreA : id du message cité.',
        { texte: z.string(), repondreA: z.string().optional() },
        async ({ texte, repondreA }) =>
          repondre(() => {
            posterDansLeCanal(projet.id, moi, texte, repondreA)
            return 'Posté.'
          })
      ),
      tool(
        'canal_reagir',
        'Réagit par un emoji à un message du canal (2e appel : retire).',
        { messageId: z.string(), emoji: z.string() },
        async ({ messageId, emoji }) =>
          repondre(() => {
            reagirDansLeCanal(projet.id, messageId, emoji, moi)
            return 'Fait.'
          })
      ),
      tool(
        'canal_lire',
        `Les ${MESSAGES_LUS_PAR_UN_AGENT} derniers messages du canal.`,
        {},
        async () =>
          repondre(() => {
            const messages = lireCanal(projet.id).slice(-MESSAGES_LUS_PAR_UN_AGENT)
            return messages.length === 0 ? 'Canal vide.' : messages.map(ligne).join('\n')
          }),
        { annotations: { readOnlyHint: true } }
      )
    ]
  })
}
