import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Automatisation, HoraireAutomatisation, PassageAutomatisation } from '@shared/contrat'
import {
  RAISON_ABSENCE,
  RAISON_CHEVAUCHEMENT,
  TOLERANCE_MS,
  chiffresDe,
  dernierPassage,
  passageADemarrer,
  passagesApresRedemarrage,
  pointer,
  prochainPassage,
  type DonneesAutomatisations
} from './regles'

// Les changements d'heure n'existent que dans un fuseau qui en a : celui de la clinique.
const fuseauDAvant = process.env.TZ
beforeAll(() => {
  process.env.TZ = 'Europe/Paris'
})
afterAll(() => {
  if (fuseauDAvant === undefined) delete process.env.TZ
  else process.env.TZ = fuseauDAvant
})

const matin: HoraireAutomatisation = { type: 'quotidien', heure: '08:00' }

const automatisation = (changement: Partial<Automatisation> = {}): Automatisation => ({
  id: 'a1',
  nom: 'Point du matin',
  projetId: 'p1',
  agentId: 'claude',
  consigne: 'Fais le point.',
  horaire: matin,
  peutModifier: false,
  accesWeb: false,
  active: true,
  raisonPause: null,
  prochainLe: new Date(2026, 11, 29, 8, 0).toISOString(),
  creeLe: new Date(2026, 11, 1).toISOString(),
  ...changement
})

const passage = (changement: Partial<PassageAutomatisation> = {}): PassageAutomatisation => ({
  id: 'x1',
  automatisationId: 'a1',
  etat: 'reussi',
  prevuLe: new Date(2026, 11, 28, 8, 0).toISOString(),
  debut: null,
  fin: null,
  coutUsd: null,
  filId: null,
  raison: null,
  ...changement
})

function relever(
  donnees: DonneesAutomatisations,
  maintenant: Date,
  options: { tolerance?: number; raison?: string } = {}
): DonneesAutomatisations {
  let rang = 0
  return pointer(
    donnees,
    maintenant,
    options.tolerance ?? TOLERANCE_MS,
    () => options.raison ?? null,
    () => `n${++rang}`
  )
}

describe('prochain passage', () => {
  it('part le jour même avant l’heure, le lendemain à l’heure pile et après', () => {
    expect(prochainPassage(matin, new Date(2026, 11, 29, 7, 59))).toEqual(
      new Date(2026, 11, 29, 8, 0)
    )
    expect(prochainPassage(matin, new Date(2026, 11, 29, 8, 0))).toEqual(
      new Date(2026, 11, 30, 8, 0)
    )
  })

  it('saute le week-end les jours ouvrés', () => {
    // 1er janvier 2027 : un vendredi.
    expect(
      prochainPassage({ type: 'jours_ouvres', heure: '08:00' }, new Date(2027, 0, 1, 9, 0))
    ).toEqual(new Date(2027, 0, 4, 8, 0))
  })

  it('attend une semaine quand le seul jour choisi vient de passer', () => {
    const lundi: HoraireAutomatisation = { type: 'jours', jours: [1], heure: '08:00' }
    expect(prochainPassage(lundi, new Date(2027, 0, 4, 8, 0))).toEqual(new Date(2027, 0, 11, 8, 0))
  })

  it('garde la cadence d’un intervalle depuis le passage prévu', () => {
    const toutesLes3h: HoraireAutomatisation = { type: 'intervalle', heures: 3 }
    expect(
      prochainPassage(toutesLes3h, new Date(2026, 11, 29, 16, 5), new Date(2026, 11, 29, 9, 0))
    ).toEqual(new Date(2026, 11, 29, 18, 0))
    expect(prochainPassage(toutesLes3h, new Date(2026, 11, 29, 9, 0))).toEqual(
      new Date(2026, 11, 29, 12, 0)
    )
  })
})

/** Tous les passages entre deux instants, en enchaînant comme le fait le relevé. */
function passagesEntre(horaire: HoraireAutomatisation, debut: string, fin: string): string[] {
  const dates: string[] = []
  let date = prochainPassage(horaire, new Date(debut))
  while (date < new Date(fin)) {
    dates.push(date.toISOString())
    date = prochainPassage(horaire, date)
  }
  return dates
}

describe('changement d’heure', () => {
  const nuit: HoraireAutomatisation = { type: 'quotidien', heure: '02:30' }

  it('en été, l’heure qui n’existe pas donne un seul passage, une heure plus tard', () => {
    // Le 28 mars 2027, 2 h devient 3 h : 02:30 n'existe pas.
    expect(passagesEntre(nuit, '2027-03-27T12:00:00Z', '2027-03-29T12:00:00Z')).toEqual([
      '2027-03-28T01:30:00.000Z',
      '2027-03-29T00:30:00.000Z'
    ])
  })

  it('en hiver, l’heure qui existe deux fois donne un seul passage', () => {
    // Le 31 octobre 2027, 3 h redevient 2 h : 02:30 existe deux fois.
    expect(passagesEntre(nuit, '2027-10-30T12:00:00Z', '2027-11-01T12:00:00Z')).toEqual([
      '2027-10-31T00:30:00.000Z',
      '2027-11-01T01:30:00.000Z'
    ])
  })

  it('un intervalle compte les heures écoulées, sans doubler ni sauter', () => {
    const chaqueHeure: HoraireAutomatisation = { type: 'intervalle', heures: 1 }
    expect(passagesEntre(chaqueHeure, '2027-10-30T23:00:00Z', '2027-10-31T03:30:00Z')).toEqual([
      '2027-10-31T00:00:00.000Z',
      '2027-10-31T01:00:00.000Z',
      '2027-10-31T02:00:00.000Z',
      '2027-10-31T03:00:00.000Z'
    ])
  })
})

describe('relevé de l’heure', () => {
  it('ne change rien tant qu’aucune heure n’est tombée', () => {
    const donnees = { automatisations: [automatisation()], passages: [] }
    expect(relever(donnees, new Date(2026, 11, 29, 7, 59))).toBe(donnees)
  })

  it('met en attente le passage dont l’heure vient de tomber', () => {
    const suite = relever(
      { automatisations: [automatisation()], passages: [] },
      new Date(2026, 11, 29, 8, 0, 20)
    )
    expect(suite.passages).toMatchObject([{ id: 'n1', etat: 'en_attente' }])
    expect(suite.automatisations[0].prochainLe).toBe(new Date(2026, 11, 30, 8, 0).toISOString())
  })

  it('au réveil, note chaque passage manqué et n’en lance aucun', () => {
    const suite = relever(
      { automatisations: [automatisation()], passages: [] },
      new Date(2026, 11, 31, 10, 0)
    )
    expect(suite.passages.map(({ etat, raison }) => ({ etat, raison }))).toEqual(
      Array(3).fill({ etat: 'manque', raison: RAISON_ABSENCE })
    )
    expect(suite.automatisations[0].prochainLe).toBe(new Date(2027, 0, 1, 8, 0).toISOString())
  })

  it('au réveil juste après l’heure, ne lance que celle-là', () => {
    const horaire: HoraireAutomatisation = { type: 'intervalle', heures: 1 }
    const suite = relever(
      { automatisations: [automatisation({ horaire })], passages: [] },
      new Date(2026, 11, 29, 11, 1)
    )
    expect(suite.passages.map(({ etat }) => etat)).toEqual([
      'manque',
      'manque',
      'manque',
      'en_attente'
    ])
  })

  it('au démarrage de l’application, une heure passée d’une minute est manquée', () => {
    const suite = relever(
      { automatisations: [automatisation()], passages: [] },
      new Date(2026, 11, 29, 8, 1),
      { tolerance: 0 }
    )
    expect(suite.passages).toMatchObject([{ etat: 'manque' }])
  })

  it('après une longue absence, ne garde que les passages de la semaine', () => {
    const horaire: HoraireAutomatisation = { type: 'intervalle', heures: 1 }
    const suite = relever(
      { automatisations: [automatisation({ horaire })], passages: [] },
      new Date(2027, 2, 1, 10, 30)
    )
    expect(suite.passages).toHaveLength(7 * 24)
  })

  it.each(['en_cours', 'en_attente'] as const)(
    'ne se double pas quand le passage d’avant est « %s »',
    (etat) => {
      const suite = relever(
        { automatisations: [automatisation()], passages: [passage({ etat })] },
        new Date(2026, 11, 29, 8, 0)
      )
      expect(suite.passages).toHaveLength(2)
      expect(suite.passages[1]).toMatchObject({ etat: 'manque', raison: RAISON_CHEVAUCHEMENT })
    }
  )

  it('met en pause avec sa raison ce qui n’a plus de projet ou d’agent', () => {
    const suite = relever(
      { automatisations: [automatisation()], passages: [passage({ etat: 'en_attente' })] },
      new Date(2026, 11, 29, 8, 0),
      { raison: 'Son projet a été retiré.' }
    )
    expect(suite.automatisations[0]).toMatchObject({
      active: false,
      raisonPause: 'Son projet a été retiré.',
      prochainLe: null
    })
    expect(suite.passages).toMatchObject([{ etat: 'interrompu' }])
  })
})

describe('un seul passage à la fois', () => {
  const premier = passage({ id: 'p1', etat: 'en_attente', prevuLe: '2026-12-29T07:00:00.000Z' })
  const second = passage({ id: 'p2', etat: 'en_attente', prevuLe: '2026-12-29T07:30:00.000Z' })

  it('fait partir le plus ancien en attente', () => {
    expect(passageADemarrer([second, premier])?.id).toBe('p1')
  })

  it('fait attendre les autres pendant qu’un passage tourne', () => {
    expect(passageADemarrer([passage({ etat: 'en_cours' }), premier])).toBeUndefined()
  })

  it('laisse passer une autre automatisation quand le fil de la première sert', () => {
    const autre = { ...second, automatisationId: 'a2' }
    expect(passageADemarrer([premier, autre], new Set(['a1']))?.id).toBe('p2')
    expect(passageADemarrer([premier], new Set(['a1']))).toBeUndefined()
  })
})

describe('après un redémarrage', () => {
  it('clôt ce qui tournait ou attendait, sans toucher au reste', () => {
    const fini = passage({ id: 'fini' })
    const suite = passagesApresRedemarrage(
      [passage({ etat: 'en_cours' }), passage({ etat: 'en_attente' }), fini],
      new Date(2026, 11, 29)
    )
    expect(suite.map(({ etat }) => etat)).toEqual(['interrompu', 'manque', 'reussi'])
    expect(suite[2]).toBe(fini)
  })
})

describe('ce que montre la page', () => {
  it('compte les passages des sept derniers jours', () => {
    const vieux = passage({ prevuLe: new Date(2026, 11, 20).toISOString() })
    const recents = (['reussi', 'erreur', 'manque', 'interrompu'] as const).map((etat) =>
      passage({ etat })
    )
    expect(chiffresDe([vieux, ...recents], new Date(2026, 11, 29))).toEqual({
      total: 4,
      reussis: 1,
      enErreur: 1,
      manques: 1
    })
  })

  it('montre le passage en route avant un passage plus récent', () => {
    const enCours = passage({ id: 'route', etat: 'en_cours' })
    const manque = passage({ etat: 'manque', prevuLe: new Date(2026, 11, 29).toISOString() })
    expect(dernierPassage([enCours, manque], 'a1')?.id).toBe('route')
    expect(dernierPassage([], 'a1')).toBeNull()
  })
})
