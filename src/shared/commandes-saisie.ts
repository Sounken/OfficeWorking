// Commandes que la saisie d'un fil réserve à l'application : elles ne partent jamais à l'agent.

export interface CommandeSaisie {
  nom: 'clear'
  /** Texte tapé, tel qu'il s'écrit. */
  syntaxe: string
  description: string
}

export const COMMANDES_SAISIE: readonly CommandeSaisie[] = [
  { nom: 'clear', syntaxe: '/clear', description: 'repartir d’un contexte vide' }
]

/** La commande que ce message désigne, ou `null` : un mot qui commence par `/` sans être une
 *  commande connue est un message ordinaire, qui part à l'agent. */
export function commandeDuMessage(texte: string): CommandeSaisie | null {
  const mot = texte.trim()
  return COMMANDES_SAISIE.find((commande) => commande.syntaxe === mot) ?? null
}

/** Commandes à suggérer pendant la frappe : le texte tapé est un début de commande. */
export function commandesSuggerees(texte: string): readonly CommandeSaisie[] {
  const debut = texte.trim()
  if (!debut.startsWith('/') || texte.includes('\n')) return []
  return COMMANDES_SAISIE.filter(
    (commande) => commande.syntaxe.startsWith(debut) && commande.syntaxe !== debut
  )
}
