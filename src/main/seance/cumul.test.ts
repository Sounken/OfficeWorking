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

describe('partDuTour, détail des jetons', () => {
  const detail = { entree: 100, sortie: 400, lectureCache: 800, ecritureCache: 200 }
  const avecDetail: Cumul = {
    coutUsd: 0.65,
    modeles: { sonnet: { jetons: 1500, coutUsd: 0.65, detail } }
  }

  it("garde le détail entier pour le premier tour d'une session neuve", () => {
    expect(partDuTour(avecDetail, null, false).modeles['sonnet'].detail).toEqual(detail)
  })

  it('retire du détail celui des tours précédents, compteur par compteur', () => {
    const precedent: Cumul = {
      coutUsd: 0.34,
      modeles: {
        sonnet: {
          jetons: 1000,
          coutUsd: 0.34,
          detail: { entree: 60, sortie: 240, lectureCache: 500, ecritureCache: 200 }
        }
      }
    }
    expect(partDuTour(avecDetail, precedent, true).modeles['sonnet'].detail).toEqual({
      entree: 40,
      sortie: 160,
      lectureCache: 300,
      ecritureCache: 0
    })
  })

  it("laisse le détail absent quand le cumul précédent n'en avait pas", () => {
    const precedent: Cumul = { coutUsd: 0.34, modeles: { sonnet: { jetons: 1000, coutUsd: 0.34 } } }
    const part = partDuTour(avecDetail, precedent, true).modeles['sonnet']
    expect(part.jetons).toBe(500)
    expect(part.detail).toBeUndefined()
  })

  it('prend le détail tel quel quand la session a recommencé son compte à zéro', () => {
    const precedent: Cumul = {
      coutUsd: 2,
      modeles: {
        sonnet: {
          jetons: 9000,
          coutUsd: 2,
          detail: { entree: 900, sortie: 900, lectureCache: 6300, ecritureCache: 900 }
        }
      }
    }
    expect(partDuTour(avecDetail, precedent, true).modeles['sonnet'].detail).toEqual(detail)
  })
})
