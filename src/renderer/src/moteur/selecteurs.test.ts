import { describe, expect, it } from 'vitest'
import type { Agent, AlerteBoucle, EtatAgent, Fil, Mission } from '@shared/contrat'
import { alerteDuFil, filsDuChef, tacheDe } from './selecteurs'

function agent(id: string, estChef = false): Agent {
  return {
    id,
    nom: id,
    role: '',
    description: '',
    consignes: '',
    modele: 'sonnet',
    effort: 'high',
    teinte: 'vert',
    estChef,
    connaissances: [],
    skills: [],
    lectureSeule: false
  }
}

function fil(id: string, participant: string, type: Fil['type'] = 'direct'): Fil {
  return {
    id,
    type,
    projetId: 'p1',
    titre: id,
    participants: [participant],
    budgetTours: 0,
    creeLe: '2026-12-08T09:00:00.000Z',
    modifieLe: '2026-12-08T09:00:00.000Z'
  }
}

const equipe = [agent('claude', true), agent('lea')]

describe('filsDuChef', () => {
  it("ne garde que les fils directs avec le chef d'équipe", () => {
    const fils = [fil('f1', 'claude'), fil('f2', 'lea'), fil('f3', 'claude', 'salon')]
    expect(filsDuChef(fils, equipe).map((f) => f.id)).toEqual(['f1'])
  })

  it("ne liste rien tant que l'équipe n'a pas de chef", () => {
    expect(filsDuChef([fil('f1', 'claude')], [agent('lea')])).toEqual([])
  })
})

describe('tacheDe', () => {
  const libre: EtatAgent = { activite: 'libre', filId: null, detail: null }
  const fils = [fil('f1', 'lea'), fil('f2', 'lea')]
  function mission(etat: Mission['etat']): Mission {
    return { id: 'm1', agentId: 'lea', filId: 'f2', etat } as Mission
  }

  it("préfère le fil de la mission en cours à celui où l'agent répond", () => {
    const etat: EtatAgent = { activite: 'travaille', filId: 'f1', detail: 'lit Chat.tsx' }
    const tache = tacheDe('lea', etat, [mission('en_cours')], fils)
    expect(tache.mission?.id).toBe('m1')
    expect(tache.fil?.id).toBe('f2')
  })

  it("se rabat sur le fil où l'agent répond quand la mission est finie", () => {
    const etat: EtatAgent = { activite: 'travaille', filId: 'f1', detail: null }
    const tache = tacheDe('lea', etat, [mission('livree')], fils)
    expect(tache.mission).toBeUndefined()
    expect(tache.fil?.id).toBe('f1')
  })

  it("n'a ni mission ni fil pour un agent libre", () => {
    expect(tacheDe('lea', libre, [], fils)).toEqual({ mission: undefined, fil: undefined })
  })
})

describe('alerteDuFil', () => {
  function alerte(filId: string, missionId: string | null, date: string): AlerteBoucle {
    return { agentId: 'lea', filId, missionId, commande: 'npm test', echecs: 3, date }
  }
  const missions = [
    { id: 'm1', filId: 'fm1', filOrigineId: 'chef' },
    { id: 'm2', filId: 'fm2', filOrigineId: 'chef' },
    { id: 'm3', filId: 'fm3', filOrigineId: 'autre' }
  ] as Mission[]

  it("donne l'alerte du fil lui-même en premier", () => {
    const alertes = {
      chef: alerte('chef', null, '2026-12-08T09:00:00Z'),
      fm1: alerte('fm1', 'm1', '2026-12-08T10:00:00Z')
    }
    expect(alerteDuFil('chef', alertes, missions)?.filId).toBe('chef')
  })

  it('fait remonter au fil du chef la plus récente alerte de ses missions', () => {
    const alertes = {
      fm1: alerte('fm1', 'm1', '2026-12-08T10:00:00Z'),
      fm2: alerte('fm2', 'm2', '2026-12-08T11:00:00Z'),
      fm3: alerte('fm3', 'm3', '2026-12-08T12:00:00Z')
    }
    expect(alerteDuFil('chef', alertes, missions)?.filId).toBe('fm2')
    expect(alerteDuFil('fm1', alertes, missions)?.filId).toBe('fm1')
    expect(alerteDuFil('rien', alertes, missions)).toBeUndefined()
  })
})
