import { describe, expect, it } from 'vitest'
import {
  PROJET_TRANSVERSE_ID,
  type Agent,
  type AlerteBoucle,
  type EtatAgent,
  type Fil,
  type Mission
} from '@shared/contrat'
import {
  alerteDuFil,
  filAOuvrirPour,
  filsDuChef,
  missionsAMontrer,
  projetParDefaut,
  tacheDe
} from './selecteurs'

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

describe('projetParDefaut', () => {
  it('garde le dernier projet utilisé quand le fil de tous les projets est plus récent', () => {
    const projets = ['p0', 'p1'].map((id) => ({ id, nom: id, chemin: id, ajouteLe: '' }))
    const transverse = {
      ...fil('t', 'accueil'),
      projetId: PROJET_TRANSVERSE_ID,
      modifieLe: '2026-12-09T09:00:00.000Z'
    }
    const choix = projetParDefaut({
      projets,
      fils: [fil('f1', 'claude'), transverse],
      missions: [],
      filOuvert: 't',
      agentId: null,
      etatAgent: undefined
    })
    expect(choix).toBe('p1')
  })
})

describe('filsDuChef', () => {
  it("ne garde que les fils directs avec le chef d'équipe", () => {
    const fils = [fil('f1', 'claude'), fil('f2', 'lea'), fil('f3', 'claude', 'salon')]
    expect(filsDuChef(fils, equipe).map((f) => f.id)).toEqual(['f1'])
  })

  it("ne liste rien tant que l'équipe n'a pas de chef", () => {
    expect(filsDuChef([fil('f1', 'claude')], [agent('lea')])).toEqual([])
  })
})

describe('filAOuvrirPour', () => {
  const libre: EtatAgent = { activite: 'libre', filId: null, detail: null }
  const ancien = { ...fil('f1', 'lea'), modifieLe: '2026-12-01T09:00:00.000Z' }
  const recent = { ...fil('f2', 'lea'), modifieLe: '2026-12-07T09:00:00.000Z' }

  it("ouvre le fil où l'agent est occupé, même si un autre est plus récent", () => {
    const etats: Record<string, EtatAgent> = {
      lea: { activite: 'travaille', filId: 'f1', detail: null }
    }
    expect(filAOuvrirPour(etats, [ancien, recent], 'lea')).toBe('f1')
  })

  it('sinon ouvre son fil direct le plus récent', () => {
    expect(filAOuvrirPour({ lea: libre }, [ancien, recent], 'lea')).toBe('f2')
  })

  it("ignore les salons et les fils d'un autre agent", () => {
    const fils = [fil('s1', 'lea', 'salon'), fil('f9', 'claude')]
    expect(filAOuvrirPour({}, fils, 'lea')).toBeUndefined()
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

describe('missionsAMontrer', () => {
  const fils = [fil('chef', 'claude'), fil('m1', 'lea'), fil('m2', 'lea'), fil('x', 'claude')]
  const mission = (id: string, filId: string, etat: Mission['etat'], debut: string): Mission =>
    ({ id, filId, filOrigineId: 'chef', etat, debut }) as Mission
  const missions = [
    mission('b', 'm2', 'en_cours', '2026-12-02'),
    mission('a', 'm1', 'livree', '2026-12-01'),
    mission('c', 'disparu', 'livree', '2026-12-03')
  ]
  const ids = (ouvert: string | undefined): string[] =>
    missionsAMontrer(missions, fils, 'chef', ouvert).map((m) => m.id)

  it('ajoute aux missions qui courent celle qu’on lit', () => {
    expect(ids('m1')).toEqual(['a', 'b'])
  })

  it('ouvrir le fil ne déplie pas ses missions finies', () => {
    expect(ids('chef')).toEqual(['b'])
    expect(ids('x')).toEqual(['b'])
    expect(ids(undefined)).toEqual(['b'])
  })
})
