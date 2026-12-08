import { describe, expect, it } from 'vitest'
import type { Message, Mission } from '@shared/contrat'
import { formaterDuree } from '@renderer/lib/format'
import { equipeDuTour, ligneDeDuree } from './duree-du-tour'

const MINUTE = 60_000
const T0 = Date.parse('2026-12-08T10:00:00.000Z')
const a = (minutes: number): string => new Date(T0 + minutes * MINUTE).toISOString()

function message(id: string, debut: number, minutes: number | null): Message {
  return {
    id,
    filId: 'fil',
    auteur: { type: 'agent', agentId: 'claude' },
    texte: '',
    pieces: [],
    actions: [],
    etat: 'termine',
    date: a(debut),
    coutUsd: null,
    ...(minutes === null
      ? {}
      : { duree: { totalMs: minutes * MINUTE, attenteAccordMs: 0, attenteFileMs: 0 } })
  }
}

function mission(id: string, agentId: string, debut: number, fin: number | null): Mission {
  return {
    id,
    titre: id,
    consigne: '',
    agentId,
    projetId: 'p',
    filOrigineId: 'fil',
    filId: `fil-${id}`,
    toucheInterface: false,
    etat: fin === null ? 'en_cours' : 'livree',
    debut: a(debut),
    fin: fin === null ? null : a(fin),
    compteRendu: null,
    coutUsd: 0
  }
}

const NOMS: Record<string, string> = { lea: 'Léa', darryl: 'Darryl' }
const nomDe = (id: string): string => NOMS[id] ?? id

describe('formaterDuree', () => {
  it('écrit secondes, minutes, heures', () => {
    expect(formaterDuree(300)).toBe('< 1 s')
    expect(formaterDuree(42_000)).toBe('42 s')
    expect(formaterDuree(12 * MINUTE)).toBe('12 min')
    expect(formaterDuree(65 * MINUTE)).toBe('1 h 05')
  })
})

describe('equipeDuTour', () => {
  it('rattache les missions lancées pendant le tour, en cours ou finies', () => {
    const tour = message('t', 0, 12)
    const missions = [mission('m1', 'lea', 2, 10), mission('m2', 'darryl', 5, null)]
    expect(equipeDuTour(tour, [tour], missions)).toEqual([
      { agentId: 'lea', dureeMs: 8 * MINUTE },
      { agentId: 'darryl', dureeMs: null }
    ])
  })

  it('rattache au tour suivant une mission revenue entre deux tours', () => {
    const premier = message('t1', 0, 2)
    const second = message('t2', 40, 3)
    const missions = [mission('m', 'darryl', 1, 39)]
    const messages = [premier, second]
    expect(equipeDuTour(second, messages, missions)).toEqual([
      { agentId: 'darryl', dureeMs: 38 * MINUTE }
    ])
    // Le premier tour l'a lancée : il la montre aussi.
    expect(equipeDuTour(premier, messages, missions)).toEqual([
      { agentId: 'darryl', dureeMs: 38 * MINUTE }
    ])
  })

  it('ignore les missions d’un autre fil ou d’avant le tour précédent', () => {
    const premier = message('t1', 0, 2)
    const second = message('t2', 40, 3)
    const ailleurs = { ...mission('x', 'lea', 41, 42), filOrigineId: 'autre' }
    const ancienne = mission('v', 'lea', -30, -10)
    expect(equipeDuTour(second, [premier, second], [ailleurs, ancienne])).toEqual([])
  })

  it('additionne les missions d’un même agent', () => {
    const tour = message('t', 0, 30)
    const missions = [mission('a', 'lea', 1, 5), mission('b', 'lea', 6, 10)]
    expect(equipeDuTour(tour, [tour], missions)).toEqual([{ agentId: 'lea', dureeMs: 8 * MINUTE }])
  })

  it('ne dit rien d’un message sans durée (écrit avant la mesure)', () => {
    const ancien = message('t', 0, null)
    expect(equipeDuTour(ancien, [ancien], [mission('m', 'lea', 0, 1)])).toEqual([])
  })
})

describe('ligneDeDuree', () => {
  it('compose la ligne du chef avec son équipe', () => {
    const tour = message('t', 0, 12)
    expect(
      ligneDeDuree(
        tour,
        [
          { agentId: 'lea', dureeMs: 8 * MINUTE },
          { agentId: 'darryl', dureeMs: 15 * MINUTE }
        ],
        nomDe
      )
    ).toBe('12 min · équipe : Léa 8 min, Darryl 15 min')
  })

  it('dit les attentes quand il y en a eu', () => {
    const tour: Message = {
      ...message('t', 0, 12),
      duree: { totalMs: 12 * MINUTE, attenteAccordMs: 3 * MINUTE, attenteFileMs: 2 * MINUTE }
    }
    expect(ligneDeDuree(tour, [{ agentId: 'lea', dureeMs: null }], nomDe)).toBe(
      '12 min (dont 3 min d’attente d’accord, 2 min en file avant) · équipe : Léa en cours'
    )
  })

  it('rien sans durée', () => {
    expect(ligneDeDuree(message('t', 0, null), [], nomDe)).toBeNull()
  })
})
