import type { Appareil, ZoneVue } from '@shared/contrat'

/** Place autour de l'appareil pour son cadre. */
const MARGE = 20

interface Rectangle {
  x: number
  y: number
  largeur: number
  hauteur: number
}

/** Où dessiner la page : toute la place, ou l'appareil centré, réduit s'il ne tient pas. */
export function zoneDeLaPage(place: Rectangle, appareil: Appareil | undefined): ZoneVue {
  if (!appareil) return { ...place, echelle: 1 }
  const echelle = Math.min(
    1,
    Math.max(0.1, (place.largeur - 2 * MARGE) / appareil.largeur),
    Math.max(0.1, (place.hauteur - 2 * MARGE) / appareil.hauteur)
  )
  const largeur = appareil.largeur * echelle
  const hauteur = appareil.hauteur * echelle
  return {
    x: place.x + (place.largeur - largeur) / 2,
    y: place.y + (place.hauteur - hauteur) / 2,
    largeur,
    hauteur,
    echelle
  }
}

export function seCroisent(a: Rectangle, b: Rectangle): boolean {
  return (
    a.x < b.x + b.largeur && b.x < a.x + a.largeur && a.y < b.y + b.hauteur && b.y < a.y + a.hauteur
  )
}
