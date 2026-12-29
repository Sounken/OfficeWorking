import { describe, expect, it } from 'vitest'
import { seCroisent, zoneDeLaPage } from './zone-web'

const PLACE = { x: 100, y: 50, largeur: 500, hauteur: 600 }
const TELEPHONE = { id: 't', nom: 'T', largeur: 400, hauteur: 800, densite: 2 }

describe('place de la page dans le panneau', () => {
  it("prend toute la place sans appareil, et centre l'appareil réduit pour tenir", () => {
    expect(zoneDeLaPage(PLACE, undefined)).toEqual({ ...PLACE, echelle: 1 })
    expect(zoneDeLaPage(PLACE, TELEPHONE)).toEqual({
      x: 210,
      y: 70,
      largeur: 280,
      hauteur: 560,
      echelle: 0.7
    })
  })

  it("n'agrandit jamais un appareil plus petit que la place", () => {
    const zone = zoneDeLaPage({ ...PLACE, largeur: 2000, hauteur: 2000 }, TELEPHONE)
    expect(zone.echelle).toBe(1)
  })

  it('voit un menu qui passe devant, pas celui qui la touche seulement', () => {
    expect(seCroisent(PLACE, { x: 0, y: 0, largeur: 101, hauteur: 51 })).toBe(true)
    expect(seCroisent(PLACE, { x: 0, y: 0, largeur: 100, hauteur: 51 })).toBe(false)
  })
})
