import type { Appareil, ZoneVue } from '@shared/contrat'
import type { Cadre } from './cadres/cadres'

/** Place laissée autour de l'appareil. */
const MARGE = 12

interface Rectangle {
  x: number
  y: number
  largeur: number
  hauteur: number
}

/** Où dessiner la page : toute la place, ou l'écran de l'appareil, centré avec son cadre et réduit
 *  s'il ne tient pas. */
export function zoneDeLaPage(
  place: Rectangle,
  appareil: Appareil | undefined,
  cadre: Cadre | undefined
): ZoneVue {
  if (!appareil) return { ...place, echelle: 1 }
  const { gauche, haut, largeur, hauteur } = cadre ?? { gauche: 0, haut: 0, ...appareil }
  const echelle = Math.min(
    1,
    Math.max(0.1, (place.largeur - 2 * MARGE) / largeur),
    Math.max(0.1, (place.hauteur - 2 * MARGE) / hauteur)
  )
  return {
    x: place.x + (place.largeur - largeur * echelle) / 2 + gauche * echelle,
    y: place.y + (place.hauteur - hauteur * echelle) / 2 + haut * echelle,
    largeur: appareil.largeur * echelle,
    hauteur: appareil.hauteur * echelle,
    echelle
  }
}

/** Vrai si un texte sombre se lit mieux sur cette couleur, donnée en `rgb(r, g, b)`. */
export function estClaire(couleur: string): boolean {
  const [rouge = 255, vert = 255, bleu = 255] = (couleur.match(/\d+/g) ?? []).map(Number)
  return 0.299 * rouge + 0.587 * vert + 0.114 * bleu > 140
}

export function seCroisent(a: Rectangle, b: Rectangle): boolean {
  return (
    a.x < b.x + b.largeur && b.x < a.x + a.largeur && a.y < b.y + b.hauteur && b.y < a.y + a.hauteur
  )
}
