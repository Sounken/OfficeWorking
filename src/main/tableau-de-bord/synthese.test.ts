import { describe, expect, it } from 'vitest'
import { jourLocal, synthetiser, type TourConsomme } from './synthese'

// Les dates sont construites en heure locale puis converties en ISO, comme le journal les
// écrit : les tests valent quel que soit le fuseau du poste qui les lance.

function tour(dateLocale: Date, partiel: Partial<TourConsomme> = {}): TourConsomme {
  return {
    date: dateLocale.toISOString(),
    agentId: 'lea',
    projetId: 'projet',
    filId: null,
    coutUsd: 1,
    modeles: [{ modele: 'opus', jetons: 100, coutUsd: 1 }],
    ...partiel
  }
}

const MAINTENANT = new Date(2026, 11, 4, 10, 0)

describe('synthetiser', () => {
  it('compte « aujourd’hui » en jour local, minuit compris', () => {
    const tours = [
      tour(new Date(2026, 11, 3, 23, 59), { coutUsd: 5 }),
      tour(new Date(2026, 11, 4, 0, 1), { coutUsd: 2 })
    ]

    const synthese = synthetiser(tours, MAINTENANT)

    expect(synthese.aujourdhui).toEqual({ coutUsd: 2, jetons: 100 })
    expect(synthese.septDerniersJours.at(-2)).toEqual({ jour: '2026-12-03', coutUsd: 5 })
    expect(synthese.septDerniersJours.at(-1)).toEqual({ jour: '2026-12-04', coutUsd: 2 })
  })

  it('bascule au jour suivant à minuit local', () => {
    const tours = [tour(new Date(2026, 11, 4, 23, 30))]

    const avantMinuit = synthetiser(tours, new Date(2026, 11, 4, 23, 59))
    const apresMinuit = synthetiser(tours, new Date(2026, 11, 5, 0, 0))

    expect(avantMinuit.aujourdhui.coutUsd).toBe(1)
    expect(apresMinuit.aujourdhui).toEqual({ coutUsd: 0, jetons: 0 })
    expect(apresMinuit.parAgent).toEqual([])
    expect(apresMinuit.septDerniersJours.at(-2)).toEqual({ jour: '2026-12-04', coutUsd: 1 })
  })

  it('rend toujours sept jours, du plus ancien à aujourd’hui, à zéro sans tour', () => {
    const synthese = synthetiser([], MAINTENANT)

    expect(synthese.septDerniersJours).toEqual([
      { jour: '2026-11-28', coutUsd: 0 },
      { jour: '2026-11-29', coutUsd: 0 },
      { jour: '2026-11-30', coutUsd: 0 },
      { jour: '2026-12-01', coutUsd: 0 },
      { jour: '2026-12-02', coutUsd: 0 },
      { jour: '2026-12-03', coutUsd: 0 },
      { jour: '2026-12-04', coutUsd: 0 }
    ])
  })

  it('garde sept jours distincts au passage à l’heure d’été', () => {
    const synthese = synthetiser([], new Date(2026, 2, 31, 12, 0))

    expect(synthese.septDerniersJours.map(({ jour }) => jour)).toEqual([
      '2026-03-25',
      '2026-03-26',
      '2026-03-27',
      '2026-03-28',
      '2026-03-29',
      '2026-03-30',
      '2026-03-31'
    ])
  })

  it('ignore les tours de plus de sept jours et ceux d’après aujourd’hui', () => {
    const tours = [
      tour(new Date(2026, 10, 27, 12, 0), { coutUsd: 10 }),
      tour(new Date(2026, 11, 5, 9, 0), { coutUsd: 20 })
    ]

    const synthese = synthetiser(tours, MAINTENANT)

    expect(synthese.septDerniersJours.every(({ coutUsd }) => coutUsd === 0)).toBe(true)
    expect(synthese.aujourdhui.coutUsd).toBe(0)
  })

  it('cumule par agent et par modèle sur aujourd’hui, par coût décroissant', () => {
    const tours = [
      tour(new Date(2026, 11, 3, 15, 0), { agentId: 'hier', coutUsd: 50 }),
      tour(new Date(2026, 11, 4, 8, 0), {
        agentId: 'lea',
        coutUsd: 1.5,
        modeles: [
          { modele: 'sonnet', jetons: 300, coutUsd: 0.5 },
          { modele: 'opus', jetons: 100, coutUsd: 1 }
        ]
      }),
      tour(new Date(2026, 11, 4, 9, 0), {
        agentId: 'marc',
        coutUsd: 3,
        modeles: [{ modele: 'opus', jetons: 200, coutUsd: 3 }]
      }),
      tour(new Date(2026, 11, 4, 9, 30), {
        agentId: 'lea',
        coutUsd: 0.25,
        modeles: [{ modele: 'sonnet', jetons: 50, coutUsd: 0.25 }]
      })
    ]

    const synthese = synthetiser(tours, MAINTENANT)

    expect(synthese.aujourdhui).toEqual({ coutUsd: 4.75, jetons: 650 })
    expect(synthese.parAgent).toEqual([
      { agentId: 'marc', coutUsd: 3, jetons: 200 },
      { agentId: 'lea', coutUsd: 1.75, jetons: 450 }
    ])
    expect(synthese.parModele).toEqual([
      { modele: 'opus', coutUsd: 4, jetons: 300 },
      { modele: 'sonnet', coutUsd: 0.75, jetons: 350 }
    ])
  })
})

describe('jourLocal', () => {
  it('écrit le jour local sur deux chiffres', () => {
    expect(jourLocal(new Date(2026, 0, 5, 0, 0))).toBe('2026-01-05')
  })
})
