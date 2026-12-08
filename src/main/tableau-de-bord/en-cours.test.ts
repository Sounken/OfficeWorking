import { describe, expect, it, vi } from 'vitest'
import { ToursEnCours } from './en-cours'
import { synthetiser, type TourConsomme } from './synthese'

const MAINTENANT = new Date('2026-12-08T10:00:00')
const IDENTITE = { agentId: 'jim', projetId: 'p1', filId: 'f1' }

function nouveauSuivi(): { suivi: ToursEnCours; journal: TourConsomme[]; prevenir: () => void } {
  const journal: TourConsomme[] = []
  const prevenir = vi.fn()
  const suivi = new ToursEnCours((tour) => journal.push(tour), prevenir)
  return { suivi, journal, prevenir }
}

function tourFinal(coutUsd: number, jetons: number): TourConsomme {
  return {
    ...IDENTITE,
    date: MAINTENANT.toISOString(),
    coutUsd,
    modeles: [{ modele: 'sonnet', jetons, coutUsd }]
  }
}

describe('ToursEnCours', () => {
  it("montre les jetons d'un tour avant sa fin, sans coût", () => {
    const { suivi, prevenir } = nouveauSuivi()
    suivi.ouvrir('t1', IDENTITE)
    suivi.noterMessage('t1', 'm1', { modele: 'sonnet', jetons: 1000 })
    suivi.noterMessage('t1', 'm2', { modele: 'sonnet', jetons: 500 })
    suivi.noterMessage('t1', 'm3', { modele: 'haiku', jetons: 40 })

    const [tour] = suivi.lister(MAINTENANT)
    expect(tour.agentId).toBe('jim')
    expect(tour.coutUsd).toBe(0)
    expect(tour.modeles).toEqual([
      { modele: 'sonnet', jetons: 1500, coutUsd: 0 },
      { modele: 'haiku', jetons: 40, coutUsd: 0 }
    ])
    expect(prevenir).toHaveBeenCalledTimes(3)
  })

  it('ne compte pas deux fois un message répété pour chacun de ses blocs', () => {
    const { suivi } = nouveauSuivi()
    suivi.ouvrir('t1', IDENTITE)
    suivi.noterMessage('t1', 'm1', { modele: 'sonnet', jetons: 800 })
    suivi.noterMessage('t1', 'm1', { modele: 'sonnet', jetons: 1000 })

    expect(suivi.lister(MAINTENANT)[0].modeles[0].jetons).toBe(1000)
  })

  it("ne liste pas un tour qui n'a encore rien consommé", () => {
    const { suivi } = nouveauSuivi()
    suivi.ouvrir('t1', IDENTITE)
    expect(suivi.lister(MAINTENANT)).toEqual([])
  })

  it('remplace le tour en cours par le total annoncé : rien ne compte deux fois', () => {
    const { suivi, journal } = nouveauSuivi()
    suivi.ouvrir('t1', IDENTITE)
    suivi.noterMessage('t1', 'm1', { modele: 'sonnet', jetons: 1500 })

    const final = tourFinal(0.25, 1600)
    suivi.terminer('t1', final)

    expect(journal).toEqual([final])
    expect(suivi.lister(MAINTENANT)).toEqual([])
    const synthese = synthetiser([...journal, ...suivi.lister(MAINTENANT)], MAINTENANT)
    expect(synthese.aujourdhui).toEqual({ coutUsd: 0.25, jetons: 1600 })
  })

  it('garde au journal les jetons déjà consommés par un tour interrompu, sans coût', () => {
    const { suivi, journal } = nouveauSuivi()
    suivi.ouvrir('t1', IDENTITE)
    suivi.noterMessage('t1', 'm1', { modele: 'sonnet', jetons: 1500 })

    suivi.terminer('t1', null)

    expect(journal).toHaveLength(1)
    expect(journal[0]).toMatchObject({
      ...IDENTITE,
      coutUsd: 0,
      modeles: [{ modele: 'sonnet', jetons: 1500, coutUsd: 0 }]
    })
    expect(suivi.lister(MAINTENANT)).toEqual([])
  })

  it("n'écrit rien pour un tour interrompu avant son premier message", () => {
    const { suivi, journal } = nouveauSuivi()
    suivi.ouvrir('t1', IDENTITE)
    suivi.terminer('t1', null)
    expect(journal).toEqual([])
  })

  it("ignore la fin qui suit l'annonce du total, et les messages tardifs", () => {
    const { suivi, journal } = nouveauSuivi()
    suivi.ouvrir('t1', IDENTITE)
    suivi.noterMessage('t1', 'm1', { modele: 'sonnet', jetons: 1500 })
    suivi.terminer('t1', tourFinal(0.25, 1600))

    suivi.terminer('t1', null)
    suivi.noterMessage('t1', 'm2', { modele: 'sonnet', jetons: 9 })

    expect(journal).toHaveLength(1)
    expect(suivi.lister(MAINTENANT)).toEqual([])
  })

  it('suit plusieurs tours à la fois, chacun pour son agent', () => {
    const { suivi } = nouveauSuivi()
    suivi.ouvrir('t1', IDENTITE)
    suivi.ouvrir('t2', { ...IDENTITE, agentId: 'lea' })
    suivi.noterMessage('t1', 'm1', { modele: 'sonnet', jetons: 100 })
    suivi.noterMessage('t2', 'm1', { modele: 'sonnet', jetons: 200 })

    const synthese = synthetiser(suivi.lister(MAINTENANT), MAINTENANT)
    expect(synthese.parAgent.map((agent) => [agent.agentId, agent.jetons])).toEqual([
      ['lea', 200],
      ['jim', 100]
    ])
  })
})
