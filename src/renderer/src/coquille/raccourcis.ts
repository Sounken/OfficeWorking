// Les raccourcis clavier de l'application, affichés dans la palette de commandes (Ctrl+K).

export type Raccourci = 'palette' | 'nouveau_fil' | 'colonne' | 'panneau' | 'reglages'

const TOUCHES: Record<string, Raccourci> = {
  k: 'palette',
  n: 'nouveau_fil',
  b: 'colonne',
  j: 'panneau',
  ',': 'reglages'
}

export const LIBELLES_RACCOURCIS: Record<Raccourci, string> = {
  palette: 'Ctrl K',
  nouveau_fil: 'Ctrl N',
  colonne: 'Ctrl B',
  panneau: 'Ctrl J',
  reglages: 'Ctrl ,'
}

/** Le raccourci d'une frappe, ou `null`. Alt est exclu : sur un clavier français, AltGr arrive
 *  comme Ctrl+Alt et sert à écrire. */
export function raccourciDe(
  touche: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'>
): Raccourci | null {
  if (!(touche.ctrlKey || touche.metaKey) || touche.altKey || touche.shiftKey) return null
  return TOUCHES[touche.key.toLowerCase()] ?? null
}
