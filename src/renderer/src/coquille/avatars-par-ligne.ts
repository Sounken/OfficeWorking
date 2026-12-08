export const TAILLE_AVATAR = 24
export const ECART = 4
/** Plus grand qu'un avatar ne devient, pour qu'une petite équipe ne montre pas des pavés. */
export const TAILLE_AVATAR_MAX = 40
/** Écart entre deux avatars agrandis. */
export const ECART_AGRANDI = 8

/** Avatars par ligne : tous sur une ligne si la largeur le permet, sinon des lignes de longueur
 *  égale (à un près), pour qu'aucun avatar ne reste seul sur la dernière. */
export function avatarsParLigne(nombre: number, largeur: number): number {
  const capacite = Math.max(1, Math.floor((largeur + ECART) / (TAILLE_AVATAR + ECART)))
  return Math.ceil(nombre / Math.ceil(nombre / capacite))
}

/** Taille d'un avatar pour que la ligne occupe toute la largeur, entre la taille de base et le
 *  plafond. */
export function tailleAvatar(parLigne: number, largeur: number): number {
  const disponible = (largeur - (parLigne - 1) * ECART_AGRANDI) / parLigne
  return Math.min(TAILLE_AVATAR_MAX, Math.max(TAILLE_AVATAR, Math.floor(disponible)))
}
