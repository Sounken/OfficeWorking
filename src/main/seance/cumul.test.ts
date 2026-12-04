import { describe, expect, it } from 'vitest'
import { partDuTour, type Cumul } from './cumul'

const total: Cumul = {
  coutUsd: 0.66,
  modeles: { sonnet: { jetons: 1500, coutUsd: 0.65 }, haiku: { jetons: 100, coutUsd: 0.01 } }
}

describe('partDuTour', () => {
  it("compte tout le total pour le premier tour d'une session neuve", () => {
    expect(partDuTour(total, null, false)).toEqual(total)
  })

  it("compte zéro pour le premier tour d'une session reprise d'ailleurs", () => {
    expect(partDuTour(total, null, true)).toEqual({ coutUsd: 0, modeles: {} })
  })

  it('retire le cumul des tours précédents', () => {
    const precedent: Cumul = {
      coutUsd: 0.35,
      modeles: { sonnet: { jetons: 1000, coutUsd: 0.34 }, haiku: { jetons: 100, coutUsd: 0.01 } }
    }
    const part = partDuTour(total, precedent, true)
    expect(part.coutUsd).toBeCloseTo(0.31)
    expect(Object.keys(part.modeles)).toEqual(['sonnet'])
    expect(part.modeles['sonnet'].jetons).toBe(500)
  })

  it('prend le total tel quel quand la session a recommencé son compte à zéro', () => {
    const precedent: Cumul = { coutUsd: 2, modeles: { sonnet: { jetons: 9000, coutUsd: 2 } } }
    expect(partDuTour(total, precedent, true).coutUsd).toBe(0.66)
  })
})
