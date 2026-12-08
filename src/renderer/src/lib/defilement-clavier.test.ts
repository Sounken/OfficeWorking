import { describe, expect, it } from 'vitest'
import { CHEVAUCHEMENT_PX, deplacementAuClavier } from './defilement-clavier'

const bas = { touche: 'PageDown', modifiee: false }
const haut = { touche: 'PageUp', modifiee: false }
const HAUTEUR = 700

describe('deplacementAuClavier', () => {
  it('fait défiler la liste depuis la zone de contenu, une page moins le chevauchement', () => {
    expect(deplacementAuClavier(bas, { genre: 'page' }, HAUTEUR)).toBe(HAUTEUR - CHEVAUCHEMENT_PX)
    expect(deplacementAuClavier(haut, { genre: 'page' }, HAUTEUR)).toBe(
      -(HAUTEUR - CHEVAUCHEMENT_PX)
    )
  })

  it("fait défiler la liste depuis une saisie d'une seule ligne", () => {
    expect(deplacementAuClavier(bas, { genre: 'saisie', lignes: 1 }, HAUTEUR)).toBeGreaterThan(0)
    expect(deplacementAuClavier(haut, { genre: 'saisie', lignes: 1 }, HAUTEUR)).toBeLessThan(0)
  })

  it('laisse la touche à une saisie de plusieurs lignes : elle y déplace le curseur', () => {
    expect(deplacementAuClavier(bas, { genre: 'saisie', lignes: 2 }, HAUTEUR)).toBeNull()
    expect(deplacementAuClavier(haut, { genre: 'saisie', lignes: 5 }, HAUTEUR)).toBeNull()
  })

  it('laisse faire le navigateur dans la liste, dans un autre champ et hors de la page', () => {
    for (const genre of ['liste', 'champ', 'ailleurs'] as const) {
      expect(deplacementAuClavier(bas, { genre }, HAUTEUR)).toBeNull()
    }
  })

  it('ignore les autres touches et les touches modifiées (sélection, raccourcis)', () => {
    expect(
      deplacementAuClavier({ touche: 'ArrowDown', modifiee: false }, { genre: 'page' }, HAUTEUR)
    ).toBeNull()
    expect(
      deplacementAuClavier({ touche: 'PageDown', modifiee: true }, { genre: 'page' }, HAUTEUR)
    ).toBeNull()
  })

  it('garde au moins une demi-page sur une liste très basse, et rien sur une liste vide', () => {
    expect(deplacementAuClavier(bas, { genre: 'page' }, 60)).toBe(30)
    expect(deplacementAuClavier(bas, { genre: 'page' }, 0)).toBe(0)
  })
})
