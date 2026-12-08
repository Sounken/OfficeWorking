import type { AuteurCanal, MessageCanal, ReactionCanal } from '@shared/contrat'

// Règles du canal de l'équipe, en fonctions pures : le registre et les outils des agents s'y
// plient, l'interface les rejoue pour ne pas proposer ce que le moteur refuserait.

export const TEXTE_MAX = 200
export const LIGNES_MAX = 2
/** Messages gardés par projet : les plus anciens partent. */
export const MESSAGES_GARDES = 200
/** Messages qu'un agent reçoit en lisant le canal : le contexte d'un tour coûte cher. */
export const MESSAGES_LUS_PAR_UN_AGENT = 10

const RE_PICTOGRAMME = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u

/** `null` si le texte est acceptable ; sinon la phrase de refus. */
export function erreurTexte(texte: string): string | null {
  const net = texte.trim()
  if (net === '') return 'Le message est vide.'
  if ([...net].length > TEXTE_MAX) {
    return `Le message dépasse ${TEXTE_MAX} caractères : raccourcis-le.`
  }
  if (net.split(/\r?\n/).length > LIGNES_MAX) {
    return `Le message dépasse ${LIGNES_MAX} lignes : raccourcis-le.`
  }
  return null
}

/** Un emoji, c'est un seul caractère perçu (un drapeau ou une famille en sont un). */
export function erreurEmoji(emoji: string): string | null {
  const caracteres = [...new Intl.Segmenter('fr', { granularity: 'grapheme' }).segment(emoji)]
  if (caracteres.length !== 1 || !RE_PICTOGRAMME.test(emoji)) {
    return 'Une réaction est un seul emoji.'
  }
  return null
}

export function memeAuteur(a: AuteurCanal, b: AuteurCanal): boolean {
  return a.type === 'agent' && b.type === 'agent' ? a.agentId === b.agentId : a.type === b.type
}

/** Pose la réaction de l'auteur, ou la retire s'il l'avait déjà posée. Une réaction sans
 *  auteur disparaît. */
export function basculerReaction(
  reactions: ReactionCanal[],
  emoji: string,
  auteur: AuteurCanal
): ReactionCanal[] {
  const existante = reactions.find((reaction) => reaction.emoji === emoji)
  if (!existante) return [...reactions, { emoji, auteurs: [auteur] }]
  const dejaPosee = existante.auteurs.some((posee) => memeAuteur(posee, auteur))
  const auteurs = dejaPosee
    ? existante.auteurs.filter((posee) => !memeAuteur(posee, auteur))
    : [...existante.auteurs, auteur]
  const modifiee = { emoji, auteurs }
  return reactions
    .map((reaction) => (reaction === existante ? modifiee : reaction))
    .filter((reaction) => reaction.auteurs.length > 0)
}

/** Ajoute le message en fin de liste et ne garde que les plus récents. */
export function ajouterEnGardantLesDerniers(
  messages: MessageCanal[],
  message: MessageCanal
): MessageCanal[] {
  return [...messages, message].slice(-MESSAGES_GARDES)
}
