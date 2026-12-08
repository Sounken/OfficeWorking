export const TAILLE_AVATAR = 24
export const ECART = 4

/** Avatars par ligne : tous sur une ligne si la largeur le permet, sinon des lignes de longueur
 *  égale (à un près), pour qu'aucun avatar ne reste seul sur la dernière. */
export function avatarsParLigne(nombre: number, largeur: number): number {
  const capacite = Math.max(1, Math.floor((largeur + ECART) / (TAILLE_AVATAR + ECART)))
  return Math.ceil(nombre / Math.ceil(nombre / capacite))
}
