import type { PieceAEnvoyer, ReponsesQuestionnaire } from '@shared/contrat'

// Règles de la file d'attente d'un fil : les messages que l'utilisateur envoie pendant un tour
// partent un par un, dans l'ordre, à la fin de chaque tour, sauf celui qu'il envoie maintenant :
// celui-là est remis à l'agent pendant son tour. Fonctions pures : l'état et les événements
// restent dans la conduite.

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

// ---------- « Envoyer maintenant » ----------

/** Sort un message précis de la file, où qu'il soit ; la pause ne change pas : les autres
 *  messages attendent comme avant. */
export function sortir(
  file: FileDuFil,
  messageId: string
): { message: MessageEnFile; reste: FileDuFil } | null {
  const message = file.messages.find((candidat) => candidat.id === messageId)
  if (!message) return null
  return { message, reste: retirer(file, messageId) }
}

/** Des messages remis à l'agent qu'il n'a pas lus (tour fini ou arrêté avant) reviennent en
 *  tête, dans leur ordre : ils partent les premiers, comme des messages en file. La pause ne
 *  change pas ici : c'est l'issue du tour qui en décide (`apresTour`). */
export function remettreDevant(file: FileDuFil, messages: readonly MessageEnFile[]): FileDuFil {
  if (messages.length === 0) return file
  return { ...file, messages: [...messages, ...file.messages] }
}

/** Ce que le tour en cours permet pour un message en file. */
export interface TourPourUnMessage {
  /** Le fil est un salon : plusieurs agents, pas un seul tour où remettre le message. */
  salon: boolean
  /** Le tour lit le dossier des pièces du fil sans demander : il existait à son départ. */
  piecesLisibles: boolean
}

export const PAS_DANS_UN_SALON =
  'Dans un salon, le message attend la fin de la discussion : il ne peut pas être remis pendant le tour.'
export const PIECES_PAS_LISIBLES =
  "Ses pièces jointes sont les premières du fil : l'agent ne pourrait pas les lire pendant ce tour. Le message partira à la fin du tour."

/** Pourquoi le message ne peut pas être remis à l'agent pendant le tour ; `null` s'il le peut.
 *  Une réponse à un questionnaire se remet comme un autre message. */
export function pasPendantLeTour(message: MessageEnFile, tour: TourPourUnMessage): string | null {
  if (tour.salon) return PAS_DANS_UN_SALON
  if (message.pieces.length > 0 && !tour.piecesLisibles) return PIECES_PAS_LISIBLES
  return null
}
