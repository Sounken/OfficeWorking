import { describe, expect, it } from 'vitest'
import {
  HAUTEUR,
  LARGEUR,
  NOMBRE_POSTES,
  PLACE_PATRON,
  PLACES,
  PLACES_ATTENTE,
  PLACES_REUNION,
  POSTES,
  coutCase
} from './plan'
import { trouverChemin } from './trajet'

describe('plan du bureau', () => {
  it('prévoit douze postes, huit sièges de réunion au moins et une file devant le patron', () => {
    expect(NOMBRE_POSTES).toBe(12)
    expect(POSTES.map((p) => p.poste)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])
    expect(PLACES_REUNION.filter((p) => p.genre === 'reunion').length).toBeGreaterThanOrEqual(8)
    expect(PLACES_ATTENTE.length).toBeGreaterThanOrEqual(4)
  })

  it('n’a pas deux places sur la même case', () => {
    const cases = PLACES.map((p) => `${p.x},${p.y}`)
    expect(new Set(cases).size).toBe(cases.length)
  })

  it('pose chaque place sur une case où l’on peut se tenir', () => {
    for (const p of PLACES) {
      expect(Number.isFinite(coutCase(p.x, p.y)), p.id).toBe(true)
    }
  })

  it('relie chaque place à toutes les autres, patron compris', () => {
    const depart = PLACE_PATRON
    for (const arrivee of PLACES) {
      const aller = trouverChemin(depart, arrivee, coutCase, LARGEUR, HAUTEUR)
      const retour = trouverChemin(arrivee, depart, coutCase, LARGEUR, HAUTEUR)
      expect(aller, `vers ${arrivee.id}`).not.toBeNull()
      expect(retour, `depuis ${arrivee.id}`).not.toBeNull()
    }
    // Depuis chaque place vers chaque autre : les détours par les sièges restent possibles.
    for (const a of PLACES) {
      for (const b of PLACES) {
        if (a === b) continue
        expect(trouverChemin(a, b, coutCase, LARGEUR, HAUTEUR), `${a.id} → ${b.id}`).not.toBeNull()
      }
    }
  })

  it('ne fait passer aucun trajet par un siège autre que celui d’arrivée', () => {
    const sieges = new Set(PLACES.filter((p) => p.posture === 'assis').map((p) => `${p.x},${p.y}`))
    for (const a of PLACES) {
      for (const b of PLACES) {
        const chemin = trouverChemin(a, b, coutCase, LARGEUR, HAUTEUR) ?? []
        const traverses = chemin.slice(0, -1).filter((c) => sieges.has(`${c.x},${c.y}`))
        expect(traverses, `${a.id} → ${b.id}`).toEqual([])
      }
    }
  })
})
