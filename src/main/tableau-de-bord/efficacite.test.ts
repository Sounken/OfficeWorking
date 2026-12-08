import { describe, expect, it } from 'vitest'
import type { Mission } from '@shared/contrat'
import { dureeDeMission, mesurerTour, synthetiserEfficacite, type TourMesure } from './efficacite'

const MINUTE = 60_000
const MAINTENANT = new Date('2026-12-08T12:00:00.000Z')

function ilYA(ms: number): string {
  return new Date(MAINTENANT.getTime() - ms).toISOString()
}

function tour(partiel: Partial<TourMesure>): TourMesure {
  return {
    date: ilYA(MINUTE),
    agentId: 'lea',
    projetId: 'p',
    filId: 'f',
    missionId: null,
    etat: 'termine',
    totalMs: 10 * MINUTE,
    attenteAccordMs: 0,
    attenteFileMs: 0,
    ...partiel
  }
}

function mission(partiel: Partial<Mission>): Mission {
  return {
    id: 'm',
    titre: 'Mission',
    consigne: 'Fais-le',
    agentId: 'lea',
    projetId: 'p',
    filOrigineId: 'f0',
    filId: 'f1',
    toucheInterface: false,
    etat: 'livree',
    debut: ilYA(30 * MINUTE),
    fin: ilYA(10 * MINUTE),
    compteRendu: null,
    coutUsd: 0,
    ...partiel
  }
}

describe('mesurerTour', () => {
  it('compte le tour du départ à la fin, attente d’accord comprise', () => {
    expect(
      mesurerTour({
        debut: 1000,
        fin: 1000 + 12 * MINUTE,
        attenteAccordMs: 3 * MINUTE,
        enFileDepuis: null
      })
    ).toEqual({ totalMs: 12 * MINUTE, attenteAccordMs: 3 * MINUTE, attenteFileMs: 0 })
  })

  it('compte le temps en file avant le départ, à part du tour', () => {
    expect(
      mesurerTour({ debut: 5 * MINUTE, fin: 6 * MINUTE, attenteAccordMs: 0, enFileDepuis: MINUTE })
    ).toEqual({ totalMs: MINUTE, attenteAccordMs: 0, attenteFileMs: 4 * MINUTE })
  })

  it('ne rend jamais de durée négative ni d’attente plus longue que le tour', () => {
    expect(
      mesurerTour({ debut: 2000, fin: 1000, attenteAccordMs: 5000, enFileDepuis: 3000 })
    ).toEqual({ totalMs: 0, attenteAccordMs: 0, attenteFileMs: 0 })
  })
})

describe('dureeDeMission', () => {
  it('rend la durée d’une mission finie, rien pour une mission en cours', () => {
    expect(dureeDeMission({ debut: ilYA(20 * MINUTE), fin: ilYA(5 * MINUTE) })).toBe(15 * MINUTE)
    expect(dureeDeMission({ debut: ilYA(20 * MINUTE), fin: null })).toBeNull()
    expect(dureeDeMission({ debut: 'n’importe quoi', fin: ilYA(0) })).toBeNull()
  })
})

describe('synthetiserEfficacite', () => {
  it('fait la moyenne des tours et des missions, par agent et en tout', () => {
    const synthese = synthetiserEfficacite(
      [
        tour({ agentId: 'lea', totalMs: 8 * MINUTE }),
        tour({ agentId: 'lea', totalMs: 4 * MINUTE }),
        tour({ agentId: 'claude', totalMs: 30 * MINUTE })
      ],
      [mission({ id: 'a', agentId: 'lea' })],
      MAINTENANT
    )
    expect(synthese.tours).toEqual({ nombre: 3, moyenneMs: 14 * MINUTE })
    expect(synthese.missions).toEqual({ nombre: 1, moyenneMs: 20 * MINUTE })
    expect(synthese.parAgent.map((agent) => agent.agentId)).toEqual(['claude', 'lea'])
    expect(synthese.parAgent[1]).toEqual({
      agentId: 'lea',
      tours: { nombre: 2, moyenneMs: 6 * MINUTE },
      missions: { nombre: 1, moyenneMs: 20 * MINUTE },
      attenteAccordMs: 0,
      attenteFileMs: 0
    })
  })

  it('additionne les attentes d’accord et en file, par agent et en tout', () => {
    const synthese = synthetiserEfficacite(
      [
        tour({ agentId: 'lea', attenteAccordMs: 2 * MINUTE, attenteFileMs: MINUTE }),
        tour({ agentId: 'jim', attenteAccordMs: 0, attenteFileMs: 5 * MINUTE })
      ],
      [],
      MAINTENANT
    )
    expect(synthese.attenteAccordMs).toBe(2 * MINUTE)
    expect(synthese.attenteFileMs).toBe(6 * MINUTE)
    expect(synthese.parAgent.find((a) => a.agentId === 'jim')?.attenteFileMs).toBe(5 * MINUTE)
  })

  it('ne garde que les sept derniers jours', () => {
    const synthese = synthetiserEfficacite(
      [tour({ date: ilYA(8 * 24 * 60 * MINUTE) }), tour({ date: ilYA(6 * 24 * 60 * MINUTE) })],
      [mission({ fin: ilYA(8 * 24 * 60 * MINUTE), debut: ilYA(8 * 24 * 60 * MINUTE + MINUTE) })],
      MAINTENANT
    )
    expect(synthese.tours.nombre).toBe(1)
    expect(synthese.missions.nombre).toBe(0)
  })

  it('écarte les missions interrompues ou en cours', () => {
    const synthese = synthetiserEfficacite(
      [],
      [
        mission({ id: 'i', etat: 'interrompue' }),
        mission({ id: 'c', etat: 'en_cours', fin: null }),
        mission({ id: 'e', etat: 'echouee' })
      ],
      MAINTENANT
    )
    expect(synthese.missions.nombre).toBe(1)
    expect(synthese.missionsLongues.map((m) => m.missionId)).toEqual(['e'])
  })

  it('classe les cinq missions les plus longues, avec leur attente d’accord', () => {
    const missions = Array.from({ length: 7 }, (_, i) =>
      mission({
        id: `m${i}`,
        titre: `Mission ${i}`,
        debut: ilYA((i + 2) * 10 * MINUTE),
        fin: ilYA(MINUTE),
        attenteAccordMs: i === 6 ? 4 * MINUTE : undefined
      })
    )
    const { missionsLongues } = synthetiserEfficacite([], missions, MAINTENANT)
    expect(missionsLongues.map((m) => m.missionId)).toEqual(['m6', 'm5', 'm4', 'm3', 'm2'])
    expect(missionsLongues[0]).toMatchObject({
      titre: 'Mission 6',
      dureeMs: 79 * MINUTE,
      attenteAccordMs: 4 * MINUTE
    })
    expect(missionsLongues[1]?.attenteAccordMs).toBe(0)
  })

  it('rend des moyennes nulles sans rien à compter', () => {
    expect(synthetiserEfficacite([], [], MAINTENANT)).toEqual({
      tours: { nombre: 0, moyenneMs: 0 },
      missions: { nombre: 0, moyenneMs: 0 },
      attenteAccordMs: 0,
      attenteFileMs: 0,
      parAgent: [],
      missionsLongues: []
    })
  })
})
