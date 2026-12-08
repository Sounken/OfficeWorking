// Page suivante et Page précédente dans une conversation (fil, canal). Le navigateur fait défiler
// le conteneur qui entoure l'élément qui a le focus ; or le focus est presque toujours hors de la
// liste des messages : dans la saisie, ou sur la zone de contenu, qui le prend à chaque clic dans
// la page. Sans aide, ces touches ne font rien défiler. Cette règle dit quand la liste doit
// défiler, et de combien ; `useDefilementClavier` l'applique.

/** Où se trouve le focus quand la touche arrive. */
export type FocusAuClavier =
  /** Dans la liste des messages : le navigateur la fait déjà défiler, ou un bloc qu'elle contient. */
  | { genre: 'liste' }
  /** Une zone de saisie de texte libre ; `lignes` : celles qu'occupe son texte. */
  | { genre: 'saisie'; lignes: number }
  /** Un autre champ (liste déroulante, case, texte modifiable) : la touche lui revient. */
  | { genre: 'champ' }
  /** Ailleurs dans la page de la conversation (zone de contenu, en-tête, bouton) ou nulle part. */
  | { genre: 'page' }
  /** Hors de la page : colonne de gauche, fenêtre ouverte par-dessus. */
  | { genre: 'ailleurs' }

export interface ToucheDefilement {
  /** `KeyboardEvent.key`. */
  touche: string
  /** Ctrl, Alt, Maj ou Windows enfoncée : sélection, raccourci, la touche n'est pas pour nous. */
  modifiee: boolean
}

/** Ce qu'une page précédente laisse visible de la page d'avant, pour garder le fil de la lecture. */
export const CHEVAUCHEMENT_PX = 40

/** Déplacement à donner à la liste des messages, en pixels (positif vers le bas), ou `null`
 *  quand la touche est laissée au navigateur. `hauteurVisible` : la hauteur de la liste. */
export function deplacementAuClavier(
  { touche, modifiee }: ToucheDefilement,
  focus: FocusAuClavier,
  hauteurVisible: number
): number | null {
  const sens = touche === 'PageDown' ? 1 : touche === 'PageUp' ? -1 : 0
  if (sens === 0 || modifiee) return null
  switch (focus.genre) {
    case 'liste':
    case 'champ':
    case 'ailleurs':
      return null
    case 'saisie':
      // Plusieurs lignes : la touche déplace le curseur dans le texte, comme partout.
      if (focus.lignes > 1) return null
      break
    case 'page':
      break
  }
  const pas = Math.max(hauteurVisible - CHEVAUCHEMENT_PX, hauteurVisible / 2)
  return sens * Math.max(0, pas)
}
