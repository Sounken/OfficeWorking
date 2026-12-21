import { describe, expect, it } from 'vitest'
import {
  NOMBRE_SEMAINES,
  composerCalendrier,
  joursDuCalendrier,
  lireCommits,
  niveauxParQuartile,
  type CommitDate
} from './calendrier'
import type { TourConsomme } from './synthese'

// Les dates sont construites en heure locale, comme Git et le journal les donnent une fois
// lues : les tests valent quel que soit le fuseau du poste qui les lance.

// Vendredi 18 décembre 2026, 10 h.
const MAINTENANT = new Date(2026, 11, 18, 10, 0)

function tour(dateLocale: Date, coutUsd = 1): TourConsomme {
  return {
    date: dateLocale.toISOString(),
    agentId: 'lea',
    projetId: 'projet',
    filId: null,
    coutUsd,
    modeles: [{ modele: 'opus', jetons: 100, coutUsd }]
  }
}

function commit(empreinte: string, dateLocale: Date): CommitDate {
  return { empreinte, date: dateLocale }
}

describe('joursDuCalendrier', () => {
  it('part du lundi d’il y a 52 semaines et finit aujourd’hui', () => {
    const jours = joursDuCalendrier(MAINTENANT)

    expect(jours[0]).toBe('2025-12-15') // un lundi
    expect(jours.at(-1)).toBe('2026-12-18')
    // 52 semaines pleines, puis lundi à vendredi de la semaine en cours.
    expect(jours).toHaveLength((NOMBRE_SEMAINES - 1) * 7 + 5)
    expect(new Set(jours).size).toBe(jours.length)
  })

  it('un lundi, la dernière semaine n’a qu’un jour ; un dimanche, elle est pleine', () => {
    expect(joursDuCalendrier(new Date(2026, 11, 14, 8))).toHaveLength(52 * 7 + 1)
    expect(joursDuCalendrier(new Date(2026, 11, 20, 23, 59))).toHaveLength(53 * 7)
  })
})

describe('lireCommits', () => {
  it('lit une empreinte et une date d’auteur par ligne, saute le reste', () => {
    const secondes = Math.floor(new Date(2026, 11, 18, 9).getTime() / 1000)
    const sortie = `ABCDEF1234567 ${secondes}\r\n\nwarning: quelque chose\n0123abc pas-un-nombre\n`

    expect(lireCommits(sortie)).toEqual([
      { empreinte: 'abcdef1234567', date: new Date(2026, 11, 18, 9) }
    ])
  })
})

describe('niveauxParQuartile', () => {
  it('range les jours actifs par quartile, laisse à 0 les jours sans rien', () => {
    expect(niveauxParQuartile([0, 1, 2, 3, 4, 5, 6, 7, 8])).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4])
  })

  it('suit l’usage de chacun : un usage léger monte aussi au plus foncé', () => {
    expect(niveauxParQuartile([1, 0, 2, 0, 3, 4])).toEqual([1, 0, 2, 0, 3, 4])
    expect(niveauxParQuartile([10, 20, 30, 400])).toEqual([1, 2, 3, 4])
  })

  it('donne le même niveau à des jours égaux, le plus haut si tous le sont', () => {
    expect(niveauxParQuartile([5, 5, 5])).toEqual([4, 4, 4])
    expect(niveauxParQuartile([1, 1, 1, 9])).toEqual([3, 3, 3, 4])
  })

  it('n’a aucun jour actif sans contribution', () => {
    expect(niveauxParQuartile([0, 0])).toEqual([0, 0])
    expect(niveauxParQuartile([])).toEqual([])
  })
})

describe('composerCalendrier', () => {
  it('additionne commits et tours au jour local, minuit compris', () => {
    const calendrier = composerCalendrier({
      commits: [
        commit('a1', new Date(2026, 11, 17, 23, 59)),
        commit('a2', new Date(2026, 11, 18, 0, 1))
      ],
      tours: [tour(new Date(2026, 11, 17, 23, 30), 2.5), tour(new Date(2026, 11, 18, 0, 0), 1)],
      maintenant: MAINTENANT
    })

    const hier = calendrier.jours.at(-2)
    const aujourdhui = calendrier.jours.at(-1)
    expect(hier).toMatchObject({ jour: '2026-12-17', commits: 1, tours: 1, coutUsd: 2.5 })
    expect(aujourdhui).toMatchObject({ jour: '2026-12-18', commits: 1, tours: 1, coutUsd: 1 })
    expect(calendrier.totalCommits).toBe(2)
    expect(calendrier.totalTours).toBe(2)
  })

  it('ne compte qu’une fois un commit vu dans deux projets du même dépôt', () => {
    const date = new Date(2026, 11, 10, 14)
    const calendrier = composerCalendrier({
      commits: [commit('abc', date), commit('abc', date), commit('def', date)],
      tours: [],
      maintenant: MAINTENANT
    })

    expect(calendrier.jours.find((j) => j.jour === '2026-12-10')?.commits).toBe(2)
    expect(calendrier.totalCommits).toBe(2)
  })

  it('ignore ce qui tombe hors de la période', () => {
    const calendrier = composerCalendrier({
      commits: [
        commit('vieux', new Date(2025, 11, 14, 12)),
        commit('futur', new Date(2026, 11, 19, 9))
      ],
      tours: [tour(new Date(2025, 0, 1))],
      maintenant: MAINTENANT
    })

    expect(calendrier.totalCommits).toBe(0)
    expect(calendrier.totalTours).toBe(0)
    expect(calendrier.jours.every((jour) => jour.niveau === 0)).toBe(true)
  })

  it('tire le niveau de la somme commits + tours, et garde les projets ignorés', () => {
    const calendrier = composerCalendrier({
      commits: [commit('c1', new Date(2026, 11, 15, 10)), commit('c2', new Date(2026, 11, 15, 11))],
      tours: [tour(new Date(2026, 11, 15, 12)), tour(new Date(2026, 11, 16, 12))],
      maintenant: MAINTENANT,
      projetsIgnores: ['Notes']
    })

    const niveau = (jour: string): number | undefined =>
      calendrier.jours.find((j) => j.jour === jour)?.niveau
    expect(niveau('2026-12-15')).toBe(4) // 3 contributions
    expect(niveau('2026-12-16')).toBe(2) // 1 contribution
    expect(niveau('2026-12-17')).toBe(0)
    expect(calendrier.projetsIgnores).toEqual(['Notes'])
  })
})
