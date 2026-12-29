import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ContexteAccord } from '../accords/accords'
import { refusDuSite, siteLibre } from './sites'

const monde = vi.hoisted(() => ({
  mode: 'automatique',
  reponse: 'autoriser',
  demandes: [] as string[]
}))
vi.mock('electron', () => ({ app: {} }))
vi.mock('../reglages/reglages', () => ({ lireReglages: () => ({ modeAccord: monde.mode }) }))
vi.mock('../accords/garde-fous-acces', () => ({
  lireGardeFousLocaux: () => ({
    ok: true,
    valeur: { basesProtegees: [], sitesInterdits: ['metier.exemple'] }
  })
}))
vi.mock('../accords/accords', () => ({
  demanderAccord: async (_: unknown, { detail }: { detail: string }) => {
    monde.demandes.push(detail.split('\n')[0])
    return monde.reponse
  }
}))

const fil = (filId: string): ContexteAccord => ({ filId, agentId: 'claude' }) as ContexteAccord
const refus = (contexte: ContexteAccord, adresse: string): Promise<string | null> =>
  refusDuSite(contexte, adresse, new AbortController().signal)

describe('où un agent peut aller', () => {
  beforeEach(() => {
    Object.assign(monde, { mode: 'automatique', reponse: 'autoriser', demandes: [] })
  })

  it('va partout sans demander en automatique, sauf sur un site interdit', async () => {
    expect(await refus(fil('a'), 'https://exemple.org/')).toBeNull()
    expect(await refus(fil('a'), 'https://metier.exemple/')).not.toBeNull()
    expect(monde.demandes).toEqual([])
  })

  it('garde un site interdit fermé dans tous les modes, sans le soumettre à accord', async () => {
    for (const mode of ['automatique', 'tout_sauf_sensible', 'demander']) {
      monde.mode = mode
      expect(await refus(fil('b'), 'https://metier.exemple/'), mode).not.toBeNull()
    }
    expect(monde.demandes).toEqual([])
  })

  it('laisse un serveur de ce poste libre, même quand chaque action se demande', () => {
    monde.mode = 'demander'
    expect(siteLibre(fil('c'), 'http://localhost:5173/')).toBe(true)
  })

  it('demande une fois par fil et par site, http valant aussi pour https', async () => {
    monde.mode = 'tout_sauf_sensible'
    expect(await refus(fil('d'), 'http://un.exemple/')).toBeNull()
    expect(await refus(fil('d'), 'https://un.exemple/page')).toBeNull()
    expect(monde.demandes).toEqual(['http://un.exemple/'])
    expect(siteLibre(fil('d'), 'https://un.exemple:8443/')).toBe(false)
    expect(siteLibre(fil('e'), 'http://un.exemple/')).toBe(false)
  })

  it("n'ouvre pas un site que l'utilisateur refuse, et le redemande ensuite", async () => {
    Object.assign(monde, { mode: 'tout_sauf_sensible', reponse: 'refuser' })
    expect(await refus(fil('f'), 'https://deux.exemple/')).not.toBeNull()
    expect(siteLibre(fil('f'), 'https://deux.exemple/')).toBe(false)
  })
})
