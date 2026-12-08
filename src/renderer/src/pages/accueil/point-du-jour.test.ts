import { describe, expect, it } from 'vitest'
import type { MissionDuPoint } from '@shared/contrat'
import { elementsDeRubrique, pointsASuivre, pointVide } from './point-du-jour'

function mission(id: string, extra: Partial<MissionDuPoint> = {}): MissionDuPoint {
  return {
    missionId: id,
    titre: id,
    agentId: 'lea',
    projetId: 'p1',
    etat: 'livree',
    fin: '2026-12-08T10:00:00.000Z',
    nonVerifie: null,
    aDecider: null,
    ...extra
  }
}

describe('éléments d’une rubrique', () => {
  it('fait un élément par puce, en rattachant les lignes de suite', () => {
    expect(elementsDeRubrique('- un\n  suite\n* deux\n\n1. trois')).toEqual([
      'un suite',
      'deux',
      'trois'
    ])
  })

  it('garde un texte sans puce en un seul élément', () => {
    expect(elementsDeRubrique('Capture en sombre,\nfaute de temps.')).toEqual([
      'Capture en sombre, faute de temps.'
    ])
    expect(elementsDeRubrique('  \n')).toEqual([])
  })
})

describe('points à suivre', () => {
  it('met les « À décider » avant les « Non vérifié »', () => {
    const points = pointsASuivre([
      mission('a', { nonVerifie: 'capture', aDecider: '- nom\n- couleur' }),
      mission('b', { aDecider: 'budget' })
    ])
    expect(points.map((p) => `${p.sorte}:${p.texte}`)).toEqual([
      'aDecider:nom',
      'aDecider:couleur',
      'aDecider:budget',
      'nonVerifie:capture'
    ])
    expect(new Set(points.map((p) => p.cle)).size).toBe(4)
  })
})

describe('point vide', () => {
  const vide = { depuis: '', missionsFinies: [], questionnairesSansReponse: [], coutHierUsd: 0 }

  it('est vide sans mission, sans questionnaire et sans dépense', () => {
    expect(pointVide(vide)).toBe(true)
    expect(pointVide({ ...vide, coutHierUsd: 0.5 })).toBe(false)
    expect(pointVide({ ...vide, missionsFinies: [mission('a')] })).toBe(false)
  })
})
