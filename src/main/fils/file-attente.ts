import type { PieceAEnvoyer, ReponsesQuestionnaire } from '@shared/contrat'

// Règles de la file d'attente d'un fil : les messages que l'utilisateur envoie pendant un tour
// partent un par un, dans l'ordre, à la fin de chaque tour. Fonctions pures : l'état et les
// événements restent dans la conduite.

export interface MessageEnFile {
  id: string
  texte: string
  /** Le contenu des pièces attend ici son départ ; l'interface n'en reçoit que les noms. */
  pieces: PieceAEnvoyer[]
  /** Message qui répond à un questionnaire du chef : les réponses partent avec lui. */
  reponses?: ReponsesQuestionnaire
  /** Entrée en file (ms depuis l'époque) : le temps d'attente compte dans la durée du tour. */
  misEnFileLe?: number
}

export interface FileDuFil {
  messages: readonly MessageEnFile[]
  /** Le tour précédent s'est arrêté sans réponse : rien ne part tant que l'utilisateur ne le
   *  décide pas, et rien n'est effacé. */
  enPause: boolean
}

export const FILE_VIDE: FileDuFil = { messages: [], enPause: false }

/** Comment s'est fini un tour. Seul un tour terminé laisse partir le message suivant. */
export type IssueDeTour = 'termine' | 'interrompu' | 'erreur'

export function ajouter(file: FileDuFil, message: MessageEnFile): FileDuFil {
  return { ...file, messages: [...file.messages, message] }
}

export function retirer(file: FileDuFil, messageId: string): FileDuFil {
  const messages = file.messages.filter((message) => message.id !== messageId)
  // Une file vidée n'a plus rien à mettre en pause.
  return { messages, enPause: file.enPause && messages.length > 0 }
}

/** Sort le premier message : il part, la file n'est plus en pause. */
export function prendre(file: FileDuFil): { suivant: MessageEnFile; reste: FileDuFil } | null {
  const [suivant, ...messages] = file.messages
  if (!suivant) return null
  return { suivant, reste: { messages, enPause: false } }
}

/** Ce que la file devient quand un tour se termine : le message suivant part après un tour
 *  terminé ; après un arrêt ou une erreur, la file passe en pause avec tous ses messages. */
export function apresTour(
  file: FileDuFil,
  issue: IssueDeTour
): { suivant: MessageEnFile | null; file: FileDuFil } {
  // Une file en pause attend le bouton « Envoyer » : un autre tour (retour de mission) ne la relance pas.
  if (file.messages.length === 0 || file.enPause) return { suivant: null, file }
  if (issue === 'termine') {
    const sortie = prendre(file)
    if (sortie) return { suivant: sortie.suivant, file: sortie.reste }
  }
  return { suivant: null, file: { ...file, enPause: true } }
}

/** Un message qui n'a pas pu partir revient en tête, la file en pause. */
export function remettreEnTete(file: FileDuFil, message: MessageEnFile): FileDuFil {
  return { messages: [message, ...file.messages], enPause: true }
}
