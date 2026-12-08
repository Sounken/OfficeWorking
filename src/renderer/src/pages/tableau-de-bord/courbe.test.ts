import { describe, expect, it } from 'vitest'
import { cheminLisse } from './courbe'

/** Ordonnées de tous les points du chemin, points de contrôle compris. */
function ordonnees(chemin: string): number[] {
  return [...chemin.matchAll(/-?\d+\.\d+,(-?\d+\.\d+)/g)].map(([, y]) => Number(y))
}

describe('cheminLisse', () => {
  it('ne sort jamais de l’intervalle des valeurs : un jour à zéro reste sur l’axe', () => {
    // Axe en bas (y = 100), un dimanche à zéro entre deux journées chargées.
    const chemin = cheminLisse([
      { x: 0, y: 80 },
      { x: 10, y: 100 },
      { x: 20, y: 10 },
      { x: 30, y: 100 },
      { x: 40, y: 40 }
    ])
    const ys = ordonnees(chemin)
    expect(Math.max(...ys)).toBeLessThanOrEqual(100)
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(10)
  })

  it('passe par chaque point', () => {
    const chemin = cheminLisse([
      { x: 0, y: 50 },
      { x: 50, y: 20 },
      { x: 100, y: 70 }
    ])
    expect(chemin.startsWith('M0.00,50.00')).toBe(true)
    expect(chemin).toContain(' 50.00,20.00 C')
    expect(chemin.endsWith(' 100.00,70.00')).toBe(true)
  })
})
