import { describe, expect, it } from 'vitest'
import type { ContributionsJour } from '@shared/contrat'
import {
  caseVisee,
  dateEnToutesLettres,
  detailDuJour,
  enSemaines,
  etiquettesDesMois,
  libelleDeCase,
  totalDesContributions
} from './calendrier'

function jour(partiel: Partial<ContributionsJour> = {}): ContributionsJour {
  return { jour: '2026-12-18', commits: 0, tours: 0, coutUsd: 0, niveau: 0, ...partiel }
}

describe('enSemaines', () => {
  it('range par sept, la dernière semaine incomplète', () => {
    const semaines = enSemaines(Array.from({ length: 16 }, (_, rang) => rang))
    expect(semaines.map((semaine) => semaine.length)).toEqual([7, 7, 2])
  })
})

describe('etiquettesDesMois', () => {
  it('nomme la première semaine de chaque mois, sans nom collé au suivant', () => {
    // La colonne d'octobre est suivie tout de suite de novembre : elle n'est pas nommée.
    const lundis = [
      '2026-10-26',
      '2026-11-02',
      '2026-11-09',
      '2026-11-16',
      '2026-11-23',
      '2026-11-30',
      '2026-12-07'
    ]
    expect(etiquettesDesMois(lundis)).toEqual([
      { colonne: 1, libelle: 'nov.' },
      { colonne: 6, libelle: 'déc.' }
    ])
  })

  it('garde la première colonne quand le mois suivant est assez loin', () => {
    const lundis = [
      '2026-11-02',
      '2026-11-09',
      '2026-11-16',
      '2026-11-23',
      '2026-11-30',
      '2026-12-07'
    ]
    expect(etiquettesDesMois(lundis).map((e) => e.colonne)).toEqual([0, 5])
  })
})

describe('dateEnToutesLettres', () => {
  it('écrit la date entière, « 1er » compris', () => {
    expect(dateEnToutesLettres('2026-12-18')).toBe('vendredi 18 décembre 2026')
    expect(dateEnToutesLettres('2026-12-01')).toBe('mardi 1er décembre 2026')
  })
})

describe('detailDuJour', () => {
  it('donne commits, tours et dépense, au singulier comme au pluriel', () => {
    expect(detailDuJour(jour({ commits: 3, tours: 1, coutUsd: 1.2 }))).toBe(
      '3 commits · 1 tour d’agent · 1,20 $'
    )
    expect(detailDuJour(jour({ commits: 1 }))).toBe('1 commit')
  })

  it('tait une dépense nulle et dit l’absence de contribution', () => {
    expect(detailDuJour(jour({ tours: 2 }))).toBe('2 tours d’agents')
    expect(detailDuJour(jour())).toBe('Aucune contribution')
  })

  it('compose le libellé lu par le lecteur d’écran', () => {
    expect(libelleDeCase(jour())).toBe('vendredi 18 décembre 2026 : aucune contribution')
    expect(libelleDeCase(jour({ commits: 2, tours: 2, coutUsd: 0.5 }))).toBe(
      'vendredi 18 décembre 2026 : 2 commits, 2 tours d’agents, 0,50 $'
    )
  })
})

describe('totalDesContributions', () => {
  it('accorde le nom au nombre', () => {
    expect(totalDesContributions(1)).toBe('1 contribution sur les 12 derniers mois')
    expect(totalDesContributions(0)).toBe('0 contribution sur les 12 derniers mois')
    expect(totalDesContributions(1234)).toMatch(/^1\s234 contributions/)
  })
})

describe('caseVisee', () => {
  it('haut et bas changent de jour, gauche et droite de semaine, sans sortir', () => {
    expect(caseVisee('ArrowDown', 3, 20)).toBe(4)
    expect(caseVisee('ArrowRight', 3, 20)).toBe(10)
    expect(caseVisee('ArrowLeft', 3, 20)).toBeNull()
    expect(caseVisee('ArrowRight', 15, 20)).toBeNull()
    expect(caseVisee('End', 3, 20)).toBe(19)
    expect(caseVisee('a', 3, 20)).toBeNull()
  })
})
