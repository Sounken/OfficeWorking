import { describe, expect, it, vi } from 'vitest'
import type { Agent, Projet } from '@shared/contrat'

// Les serveurs d'outils touchent à Electron et au disque : seul ce qu'ils reçoivent compte ici.
vi.mock('../connexions/outil', () => ({ serveurBases: vi.fn(() => ({ name: 'bases' })) }))
vi.mock('../serveurs/outil', () => ({ serveurServeurs: vi.fn(() => ({ name: 'serveurs' })) }))
vi.mock('../equipe/outils-equipe', () => ({ serveurEquipe: vi.fn(() => ({ name: 'equipe' })) }))

import { serveurEquipe } from '../equipe/outils-equipe'
import { agentPourLeFil } from './lecture-seule'
import { outilsDeDiscussion, outilsDeTravail, type ActionsDuTour } from './outils'
import { outilsDuProfil } from './outils-integres'

const chef: Agent = {
  id: 'claude',
  nom: 'Claude',
  role: "Chef d'équipe",
  description: 'Confie les missions.',
  consignes: 'Tu mènes l’équipe.',
  modele: 'sonnet',
  effort: 'high',
  teinte: 'vert',
  estChef: true,
  connaissances: [],
  skills: [],
  lectureSeule: false
}
const projet = { id: 'p1', nom: 'Appli', chemin: 'C:\\Projets\\Appli' } as unknown as Projet

describe('agent dans un fil en lecture seule', () => {
  it('n’a que la lecture, et le web si l’automatisation le donne, même quand c’est le chef', () => {
    const lecture = ['Read', 'Grep', 'Glob']
    const outils = (sansWeb: boolean): string[] =>
      outilsDuProfil('travail', agentPourLeFil(chef, { lectureSeule: true, sansWeb }))
    expect(outils(true)).toEqual(lecture)
    expect(outils(false)).toEqual([...lecture, 'WebSearch', 'WebFetch'])
  })

  it('n’a ni les bases, ni les serveurs, ni les outils réservés au chef', () => {
    const lecteur = agentPourLeFil(chef, { lectureSeule: true })
    const outils = outilsDeTravail(
      { agent: lecteur, projet, filId: 'f1', missionId: null },
      {} as unknown as ActionsDuTour
    )
    expect(Object.keys(outils)).toEqual(['equipe'])
    // `serveurEquipe` donne les outils du chef d'après `estChef`.
    expect(vi.mocked(serveurEquipe).mock.lastCall?.[0].agent.estChef).toBe(false)
    expect(Object.keys(outilsDeDiscussion(lecteur))).toEqual([])
  })

  it('garde sa fiche dans un fil ordinaire, et le moins de droits si le fil a disparu', () => {
    expect(agentPourLeFil(chef, {})).toBe(chef)
    expect(agentPourLeFil(chef, undefined)).toMatchObject({
      lectureSeule: true,
      estChef: false,
      sansWeb: true
    })
  })
})
