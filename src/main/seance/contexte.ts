// Fichier sans Electron : la règle se teste seule.

export interface UsageAppel {
  input_tokens: number
  output_tokens: number
  cache_read_input_tokens?: number | null
  cache_creation_input_tokens?: number | null
}

/** Les jetons d'un appel au modèle : entrée, sortie et cache. C'est aussi la taille du contexte
 *  de la séance après cet appel : l'entrée contient tout l'historique, la sortie le prolonge. */
export function jetonsDeLAppel(usage: UsageAppel): number {
  return (
    usage.input_tokens +
    usage.output_tokens +
    (usage.cache_read_input_tokens ?? 0) +
    (usage.cache_creation_input_tokens ?? 0)
  )
}

/** Fenêtre annoncée pour le modèle du dernier appel ; `null` si Claude Code ne la donne pas. */
export function fenetreDuModele(
  modele: string | null,
  parModele: Record<string, { contextWindow: number }>
): number | null {
  const fenetre = modele === null ? undefined : parModele[modele]?.contextWindow
  return fenetre !== undefined && fenetre > 0 ? fenetre : null
}
