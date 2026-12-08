import { describe, expect, it } from 'vitest'
import type { Agent, EtatAgent, Fil, Mission } from '@shared/contrat'
import { filsDuChef, tacheDe } from './selecteurs'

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
