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

/** Plafond du contexte d'une séance, en jetons (décision de Damien, 08/12/2026) : Claude Code
 *  compacte la conversation vers ce seuil au lieu de la fenêtre du modèle (1 M pour Opus).
 *  Seul endroit où le chiffre est écrit : le seuil transmis à Claude Code et le pourcentage
 *  affiché en viennent tous deux. */
export const PLAFOND_CONTEXTE = 300_000

/** Variable qui fixe la fenêtre d'auto-compactage de Claude Code (≥ 100 000, plafonnée par lui à
 *  la fenêtre du modèle) ; elle l'emporte sur les réglages du poste (`autoCompactWindow`).
 *  Source : https://code.claude.com/docs/en/model-config.md#set-the-auto-compact-window */
export const VARIABLE_FENETRE_COMPACTAGE = 'CLAUDE_CODE_AUTO_COMPACT_WINDOW'

/** Environnement de la séance : celui de l'application (c'est ce qu'hérite Claude Code quand
 *  `env` est absent) plus le seuil de compactage. Aucune autre variable n'est ajoutée. */
export function environnementDeSeance(
  base: Record<string, string | undefined>
): Record<string, string | undefined> {
  return { ...base, [VARIABLE_FENETRE_COMPACTAGE]: String(PLAFOND_CONTEXTE) }
}

/** Fenêtre effective d'une séance : la plus petite du modèle et du plafond. */
export function fenetreEffective(fenetreDuModele: number): number {
  return Math.min(fenetreDuModele, PLAFOND_CONTEXTE)
}

/** Fenêtre effective pour le modèle du dernier appel (min(fenêtre du modèle, plafond)) ; `null` si
 *  Claude Code ne donne pas la fenêtre du modèle. */
export function fenetreDuModele(
  modele: string | null,
  parModele: Record<string, { contextWindow: number }>
): number | null {
  const fenetre = modele === null ? undefined : parModele[modele]?.contextWindow
  return fenetre !== undefined && fenetre > 0 ? fenetreEffective(fenetre) : null
}
