import { describe, expect, it } from 'vitest'
import { estClaire, seCroisent, zoneDeLaPage } from './zone-web'

const PLACE = { x: 100, y: 50, largeur: 500, hauteur: 600 }
const TELEPHONE = {
  id: 't',
  nom: 'T',
  largeur: 400,
  hauteur: 800,
  densite: 2,
  barre: 40,
  bas: 30,
  rayon: 30
}
const CADRE = { image: '', gauche: 20, haut: 100, largeur: 440, hauteur: 1152 }

describe('place de la page dans le panneau', () => {
  it("prend toute la place sans appareil, et réduit l'appareil avec son cadre pour tenir", () => {
    expect(zoneDeLaPage(PLACE, undefined, undefined)).toEqual({ ...PLACE, echelle: 1 })
    expect(zoneDeLaPage(PLACE, TELEPHONE, CADRE)).toEqual({
      x: 250,
      y: 112,
      largeur: 200,
      hauteur: 400,
      echelle: 0.5
    })
  })

  it("n'agrandit jamais un appareil plus petit que la place", () => {
    const zone = zoneDeLaPage({ ...PLACE, largeur: 2000, hauteur: 2000 }, TELEPHONE, CADRE)
    expect(zone.echelle).toBe(1)
  })

  it("choisit l'encre de la barre d'état d'après la page", () => {
    expect(estClaire('rgb(255, 255, 255)')).toBe(true)
    expect(estClaire('rgb(24, 24, 27)')).toBe(false)
  })

  it('voit un menu qui passe devant, pas celui qui la touche seulement', () => {
    expect(seCroisent(PLACE, { x: 0, y: 0, largeur: 101, hauteur: 51 })).toBe(true)
    expect(seCroisent(PLACE, { x: 0, y: 0, largeur: 100, hauteur: 51 })).toBe(false)
  })
})
