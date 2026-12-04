import { describe, expect, it } from 'vitest'
import type { SessionMessage } from '@anthropic-ai/claude-agent-sdk'
import { echangeDepuisSession } from './historique'

function message(
  type: SessionMessage['type'],
  contenu: unknown,
  parent: string | null = null
): SessionMessage {
  return {
    type,
    uuid: 'u',
    session_id: 's',
    message: { role: type, content: contenu },
    parent_tool_use_id: parent,
    parent_agent_id: null
  }
}

describe('reprise d’une conversation Claude Code', () => {
  it('reprend le texte de l’utilisateur et celui de l’assistant', () => {
    expect(echangeDepuisSession(message('user', 'Bonjour'))).toEqual({
      deLUtilisateur: true,
      texte: 'Bonjour'
    })
    const blocs = [
      { type: 'thinking', thinking: '…' },
      { type: 'text', text: 'Je regarde.' },
      { type: 'tool_use', id: 't', name: 'Read', input: {} },
      { type: 'text', text: 'Voilà.' }
    ]
    expect(echangeDepuisSession(message('assistant', blocs))).toEqual({
      deLUtilisateur: false,
      texte: 'Je regarde.\n\nVoilà.'
    })
  })

  it('ignore les résultats d’outils, les textes techniques et les sous-agents', () => {
    expect(
      echangeDepuisSession(message('user', [{ type: 'tool_result', tool_use_id: 't' }]))
    ).toBeNull()
    expect(
      echangeDepuisSession(
        message(
          'user',
          '<command-message>revue</command-message>\n<command-name>/revue</command-name>'
        )
      )
    ).toBeNull()
    expect(echangeDepuisSession(message('assistant', 'Sous-tâche', 'outil-1'))).toBeNull()
  })

  it('ignore un message illisible sans lever', () => {
    const illisible = { ...message('user', ''), message: 42 }
    expect(echangeDepuisSession(illisible)).toBeNull()
  })
})
