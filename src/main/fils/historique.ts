import type { SessionMessage } from '@anthropic-ai/claude-agent-sdk'

// Reprise d'une conversation Claude Code dans un fil : on n'en garde que ce qu'un humain y a
// lu, les textes de l'utilisateur et de l'assistant. Le format interne d'un message n'est pas
// typé par le SDK (`message: unknown`) : tout ce qui ne se lit pas est ignoré, sans casser
// l'import.

export interface EchangeRepris {
  deLUtilisateur: boolean
  texte: string
}

interface BlocTexte {
  type: 'text'
  text: string
}

function estBlocTexte(bloc: unknown): bloc is BlocTexte {
  return (
    typeof bloc === 'object' &&
    bloc !== null &&
    'type' in bloc &&
    bloc.type === 'text' &&
    'text' in bloc &&
    typeof bloc.text === 'string'
  )
}

/** Textes que Claude Code glisse dans la conversation sans que personne ne les ait écrits :
 *  commandes (`<command-name>`), rappels (`<system-reminder>`), sorties de commandes locales. */
function estTexteTechnique(texte: string): boolean {
  return (
    (/^<[a-z][\w-]*>/.test(texte) && /<\/[a-z][\w-]*>$/.test(texte)) ||
    texte.startsWith('[Request interrupted')
  )
}

function textesDuContenu(contenu: unknown): string[] {
  if (typeof contenu === 'string') return [contenu]
  if (!Array.isArray(contenu)) return []
  return contenu.filter(estBlocTexte).map((bloc) => bloc.text)
}

/** Ce qu'un message de session donne à lire dans un fil ; `null` s'il n'y a rien à reprendre. */
export function echangeDepuisSession(message: SessionMessage): EchangeRepris | null {
  // Un message rattaché à un appel d'outil appartient à un sous-agent, pas à la conversation.
  if (message.type === 'system' || message.parent_tool_use_id !== null) return null
  const contenu =
    typeof message.message === 'object' && message.message !== null && 'content' in message.message
      ? message.message.content
      : undefined
  const texte = textesDuContenu(contenu)
    .map((morceau) => morceau.trim())
    .filter((morceau) => morceau !== '' && !estTexteTechnique(morceau))
    .join('\n\n')
  return texte === '' ? null : { deLUtilisateur: message.type === 'user', texte }
}
