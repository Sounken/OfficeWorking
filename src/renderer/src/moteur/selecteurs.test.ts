import { describe, expect, it } from 'vitest'
import type { Agent, Fil } from '@shared/contrat'
import { filsDuChef } from './selecteurs'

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
    skills: []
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
