import type { AuteurCanal, MessageCanal, ReactionCanal } from '@shared/contrat'

// Règles du canal de l'équipe, en fonctions pures : le registre et les outils des agents s'y
// plient, l'interface les rejoue pour ne pas proposer ce que le moteur refuserait.

export const TEXTE_MAX = 200
export const LIGNES_MAX = 2
/** Messages gardés par projet : les plus anciens partent. */
export const MESSAGES_GARDES = 200
/** Messages qu'un agent reçoit en lisant le canal : le contexte d'un tour coûte cher. */
export const MESSAGES_LUS_PAR_UN_AGENT = 10

/** Réactions distinctes par message : au-delà, la ligne de réactions déborde l'écran. */
export const REACTIONS_MAX = 8

/** Les seuls emojis acceptés en réaction. Liste fermée : un emoji suivi de caractères invisibles
 *  (tags, accents empilés) passerait pour un seul caractère et ferait voyager du texte caché. */
export const EMOJIS_AUTORISES: readonly string[] = [
  '👍',
  '👎',
  '👀',
  '🎉',
  '✅',
  '❓',
  '🙏',
  '❌',
  '❤️',
  '😄',
  '🤔',
  '⚠️',
  '🚀',
  '🔥',
  '👏'
]

// Cc : caractères de contrôle ; Cf : caractères de format invisibles (largeur nulle, inversions
// de sens, tags). Permis : les sauts de ligne, et le liant U+200D d'un emoji composé (le
// sélecteur U+FE0F n'est pas un Cf).
const RE_INVISIBLE_REFUSE = /(?![\n\r\u200D])[\p{Cc}\p{Cf}]/u
const RE_SAUT_DE_LIGNE = /\r\n|[\n\r\u2028\u2029]/

/** `null` si le texte est acceptable ; sinon la phrase de refus. */
export function erreurTexte(texte: string): string | null {
  const net = texte.trim()
  if (net === '') return 'Le message est vide.'
  if (RE_INVISIBLE_REFUSE.test(net)) {
    return 'Le message contient un caractère invisible : retire-le.'
  }
  if ([...net].length > TEXTE_MAX) {
    return `Le message dépasse ${TEXTE_MAX} caractères : raccourcis-le.`
  }
  if (net.split(RE_SAUT_DE_LIGNE).length > LIGNES_MAX) {
    return `Le message dépasse ${LIGNES_MAX} lignes : raccourcis-le.`
  }
  return null
}

/** Une réaction est un emoji de la liste fermée. */
export function erreurEmoji(emoji: string): string | null {
  return EMOJIS_AUTORISES.includes(emoji) ? null : "Cet emoji n'est pas proposé en réaction."
}

/** Refuse une nouvelle réaction distincte quand le message en porte déjà `REACTIONS_MAX`. */
export function erreurReactions(reactions: ReactionCanal[], emoji: string): string | null {
  const refus = erreurEmoji(emoji)
  if (refus) return refus
  if (
    reactions.length >= REACTIONS_MAX &&
    !reactions.some((reaction) => reaction.emoji === emoji)
  ) {
    return `Ce message porte déjà ${REACTIONS_MAX} réactions différentes.`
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
