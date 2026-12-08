import { describe, expect, it } from 'vitest'
import type { MissionDuPoint } from '@shared/contrat'
import {
  amorceChef,
  clePoint,
  elementsDeRubrique,
  pointsASuivre,
  pointVide,
  repartirPoints
} from './point-du-jour'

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

describe('clé d’un point', () => {
  it('ne dépend ni du rang, ni des espaces, mais de la mission, de la sorte et du texte', () => {
    const seul = pointsASuivre([mission('a', { aDecider: 'budget' })])[0]
    const apres = pointsASuivre([mission('a', { aDecider: '- autre\n- budget' })])[1]
    expect(apres.cle).toBe(seul.cle)
    expect(clePoint('a', 'aDecider', ' budget  du\nmois ')).toBe(
      clePoint('a', 'aDecider', 'budget du mois')
    )
    expect(clePoint('b', 'aDecider', 'budget')).not.toBe(seul.cle)
    expect(clePoint('a', 'nonVerifie', 'budget')).not.toBe(seul.cle)
    expect(clePoint('a', 'aDecider', 'budgets')).not.toBe(seul.cle)
  })

  it('est la même d’un appel à l’autre', () => {
    expect(clePoint('m1', 'nonVerifie', 'capture')).toBe(clePoint('m1', 'nonVerifie', 'capture'))
  })

  it('n’en garde qu’un pour deux points identiques d’une même mission', () => {
    const points = pointsASuivre([mission('a', { aDecider: '- oui ?\n- oui ?\n- non ?' })])
    expect(points.map((p) => p.texte)).toEqual(['oui ?', 'non ?'])
  })
})

describe('points classés', () => {
  const points = pointsASuivre([
    mission('a', { aDecider: '- nom\n- couleur', nonVerifie: 'capture' }),
    mission('b', { aDecider: 'budget' })
  ])

  it('retire les points classés et les garde à part, dans l’ordre', () => {
    const classes = [points[1].cle, points[3].cle]
    const { aSuivre, classes: ranges } = repartirPoints(points, classes)
    expect(aSuivre.map((p) => p.texte)).toEqual(['nom', 'budget'])
    expect(ranges.map((p) => p.texte)).toEqual(['couleur', 'capture'])
  })

  it('ne retire rien sans classement, et ignore une clé qui ne correspond à aucun point', () => {
    expect(repartirPoints(points, []).aSuivre).toHaveLength(4)
    expect(repartirPoints(points, ['m-disparue:aDecider:00000000'])).toEqual({
      aSuivre: points,
      classes: []
    })
  })

  it('rend un point à suivre dès qu’il est déclassé', () => {
    const classes = points.map((p) => p.cle)
    expect(repartirPoints(points, classes).aSuivre).toEqual([])
    expect(repartirPoints(points, classes.slice(1)).aSuivre).toEqual([points[0]])
  })
})

describe('message au chef d’équipe', () => {
  it('annonce la mission, l’agent et le point, et laisse la suite à écrire', () => {
    const point = pointsASuivre([
      mission('m1', { titre: 'Purge du journal', aDecider: 'Garder 30 j ?' })
    ])[0]
    expect(amorceChef(point, 'Jim')).toBe(
      'À propos de la mission « Purge du journal » (Jim) : Garder 30 j ? — '
    )
  })
})

describe('point vide', () => {
  const vide = {
    depuis: '',
    missionsFinies: [],
    questionnairesSansReponse: [],
    coutHierUsd: 0,
    pointsClasses: []
  }

  it('est vide sans mission, sans questionnaire et sans dépense', () => {
    expect(pointVide(vide)).toBe(true)
    expect(pointVide({ ...vide, coutHierUsd: 0.5 })).toBe(false)
    expect(pointVide({ ...vide, missionsFinies: [mission('a')] })).toBe(false)
  })
})
