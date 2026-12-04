import { describe, expect, it } from 'vitest'
import { trouverChemin } from './trajet'

/** Grille de test : `#` ne se traverse pas, `s` coûte cher (un siège), le reste coûte 1. */
function grille(lignes: string[]): {
  cout: (x: number, y: number) => number
  l: number
  h: number
} {
  return {
    cout: (x, y) => {
      const c = lignes[y]?.[x]
      if (c === undefined || c === '#') return Infinity
      return c === 's' ? 8 : 1
    },
    l: lignes[0].length,
    h: lignes.length
  }
}

describe('trouverChemin', () => {
  it('rend le plus court chemin en ligne droite', () => {
    const g = grille(['.....', '.....', '.....'])
    const chemin = trouverChemin({ x: 0, y: 1 }, { x: 4, y: 1 }, g.cout, g.l, g.h)
    expect(chemin).toEqual([
      { x: 1, y: 1 },
      { x: 2, y: 1 },
      { x: 3, y: 1 },
      { x: 4, y: 1 }
    ])
  })

  it('contourne un obstacle par le plus court', () => {
    const g = grille(['.....', '.###.', '.....', '.....'])
    const chemin = trouverChemin({ x: 2, y: 0 }, { x: 2, y: 2 }, g.cout, g.l, g.h)
    expect(chemin).not.toBeNull()
    expect(chemin).toHaveLength(6)
    expect(chemin!.every((c) => !(c.y === 1 && c.x >= 1 && c.x <= 3))).toBe(true)
    expect(chemin!.at(-1)).toEqual({ x: 2, y: 2 })
  })

  it('avance case par case, sans diagonale', () => {
    const g = grille(['......', '..##..', '......'])
    const chemin = trouverChemin({ x: 0, y: 0 }, { x: 5, y: 2 }, g.cout, g.l, g.h)!
    let precedente = { x: 0, y: 0 }
    for (const c of chemin) {
      expect(Math.abs(c.x - precedente.x) + Math.abs(c.y - precedente.y)).toBe(1)
      precedente = c
    }
  })

  it('évite de traverser un siège quand un détour reste court', () => {
    const g = grille(['...', '.s.', '...'])
    const chemin = trouverChemin({ x: 1, y: 0 }, { x: 1, y: 2 }, g.cout, g.l, g.h)!
    expect(chemin).not.toContainEqual({ x: 1, y: 1 })
  })

  it('atteint un siège quand il est la destination', () => {
    const g = grille(['...', '.s.', '...'])
    expect(trouverChemin({ x: 1, y: 0 }, { x: 1, y: 1 }, g.cout, g.l, g.h)).toEqual([
      { x: 1, y: 1 }
    ])
  })

  it('rend null quand la cible est enfermée ou dans un mur', () => {
    const g = grille(['.....', '.###.', '.#.#.', '.###.'])
    expect(trouverChemin({ x: 0, y: 0 }, { x: 2, y: 2 }, g.cout, g.l, g.h)).toBeNull()
    expect(trouverChemin({ x: 0, y: 0 }, { x: 1, y: 1 }, g.cout, g.l, g.h)).toBeNull()
  })

  it('rend un chemin vide quand le départ est l’arrivée', () => {
    const g = grille(['...'])
    expect(trouverChemin({ x: 1, y: 0 }, { x: 1, y: 0 }, g.cout, g.l, g.h)).toEqual([])
  })

  it('préfère un trajet en L à un escalier de même longueur', () => {
    const g = grille(['.....', '.....', '.....', '.....', '.....'])
    const chemin = trouverChemin({ x: 0, y: 0 }, { x: 4, y: 4 }, g.cout, g.l, g.h)!
    let virages = 0
    let direction = ''
    let precedente = { x: 0, y: 0 }
    for (const c of chemin) {
      const d = c.x !== precedente.x ? 'h' : 'v'
      if (direction && d !== direction) virages++
      direction = d
      precedente = c
    }
    expect(chemin).toHaveLength(8)
    expect(virages).toBe(1)
  })
})
