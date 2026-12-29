import { describe, expect, it, vi } from 'vitest'
import type { Agent, Projet } from '@shared/contrat'

// Les serveurs d'outils touchent à Electron et au disque : seul leur nom compte ici.
vi.mock('../connexions/outil', () => ({ serveurBases: vi.fn(() => ({ name: 'bases' })) }))
vi.mock('../serveurs/outil', () => ({ serveurServeurs: vi.fn(() => ({ name: 'serveurs' })) }))
vi.mock('../equipe/outils-equipe', () => ({ serveurEquipe: vi.fn(() => ({ name: 'equipe' })) }))

vi.mock('../remplissage/outil', () => ({
  serveurRemplissage: vi.fn(() => ({ name: 'remplissage' }))
}))

import { outilsDeDiscussion, outilsDeTravail, type ActionsDuTour } from './outils'
import { serveurBases } from '../connexions/outil'

const agent: Agent = {
  id: 'oscar',
  nom: 'Oscar',
  role: 'Partenaire de réflexion',
  description: 'Confronte des idées.',
  consignes: 'Tu réfléchis avec Damien.',
  modele: 'opus',
  effort: 'high',
  teinte: 'bleu',
  estChef: false,
  connaissances: [],
  skills: [],
  lectureSeule: false
}
const projet = { id: 'p1', nom: 'Appli', chemin: 'C:\\Projets\\Appli' } as unknown as Projet
const actions = {} as unknown as ActionsDuTour

describe('serveurs d’outils d’un agent', () => {
  it('un agent ordinaire reçoit les bases, les serveurs, le navigateur et le remplissage, mais les bases seules en discussion', () => {
    const travail = outilsDeTravail({ agent, projet, filId: 'f1', missionId: null }, actions)
    expect(Object.keys(travail)).toEqual([
      'bases',
      'serveurs',
      'navigateur',
      'remplissage',
      'equipe'
    ])
    expect(Object.keys(outilsDeDiscussion(agent))).toEqual(['bases'])
  })

  it('un agent en lecture seule ne reçoit ni les bases ni les serveurs', () => {
    vi.mocked(serveurBases).mockClear()
    const lecteur = { ...agent, lectureSeule: true }
    const travail = outilsDeTravail(
      { agent: lecteur, projet, filId: 'f1', missionId: null },
      actions
    )
    expect(Object.keys(travail)).not.toContain('bases')
    expect(Object.keys(travail)).toEqual(['equipe'])
    expect(Object.keys(outilsDeDiscussion(lecteur))).toEqual([])
    expect(serveurBases).not.toHaveBeenCalled()
  })
})
