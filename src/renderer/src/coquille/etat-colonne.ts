import { creerMagasin } from '@renderer/lib/magasin'

/** La colonne de gauche est repliée (bouton de l'en-tête, Ctrl+B). */
const repliee = creerMagasin<boolean>('officeworking.colonne-repliee', (brut) => brut === 'true')

export const useColonneRepliee = repliee.utiliser

export function basculerColonne(): void {
  repliee.ecrire(!repliee.lire())
}
