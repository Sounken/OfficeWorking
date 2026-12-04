import { describe, expect, it } from 'vitest'
import type { Evenement } from '@shared/contrat'
import {
  creerRegistreAccords,
  type ContexteAccord,
  type ObjetAccord,
  type RegistreAccords
} from './attente'

const CONTEXTE: ContexteAccord = {
  agentId: 'lea',
  projetId: 'p1',
  filId: 'f1',
  missionId: null
}
const SUPPRESSION: ObjetAccord = {
  motif: 'suppression',
  resume: 'Supprimer des fichiers ou des dossiers',
  detail: 'rm -rf dist'
}
const INTERFACE: ObjetAccord = {
  motif: 'interface_hors_mission',
  resume: "Modifier l'interface : src/App.tsx",
  detail: 'src/App.tsx'
}

interface Banc {
  registre: RegistreAccords
  /** Événements diffusés, dans l'ordre. */
  evenements: Evenement[]
  /** Occupations d'agents encore en cours. */
  occupes: string[]
}

function monterRegistre(): Banc {
  const evenements: Evenement[] = []
  const occupes: string[] = []
  let compteur = 0
  const registre = creerRegistreAccords({
    diffuser: (evenement) => evenements.push(evenement),
    occuperAgent(agentId, _filId, detail) {
      const marque = `${agentId}:${detail}`
      occupes.push(marque)
      return () => occupes.splice(occupes.indexOf(marque), 1)
    },
    nouvelIdentifiant: () => `d${++compteur}`,
    maintenant: () => new Date('2026-12-04T10:00:00Z')
  })
  return { registre, evenements, occupes }
}

describe('cycle d’une demande d’accord', () => {
  it('diffuse la demande, occupe l’agent, puis rend la réponse et libère', async () => {
    const { registre, evenements, occupes } = monterRegistre()
    const reponse = registre.demander(CONTEXTE, SUPPRESSION, new AbortController().signal)

    expect(occupes).toEqual(['lea:Supprimer des fichiers ou des dossiers'])
    expect(evenements).toEqual([
      {
        type: 'accord_demande',
        demande: {
          id: 'd1',
          ...CONTEXTE,
          ...SUPPRESSION,
          date: '2026-12-04T10:00:00.000Z'
        }
      }
    ])
    expect(registre.enAttente().map((d) => d.id)).toEqual(['d1'])

    registre.repondre('d1', 'autoriser')

    await expect(reponse).resolves.toBe('autoriser')
    expect(occupes).toEqual([])
    expect(evenements.at(-1)).toEqual({ type: 'accord_resolu', demandeId: 'd1' })
    expect(registre.enAttente()).toEqual([])
  })

  it('un refus est rendu tel quel', async () => {
    const { registre } = monterRegistre()
    const reponse = registre.demander(CONTEXTE, SUPPRESSION, new AbortController().signal)
    registre.repondre('d1', 'refuser')
    await expect(reponse).resolves.toBe('refuser')
  })

  it('l’annulation du tour vaut refus et résout la demande', async () => {
    const { registre, evenements, occupes } = monterRegistre()
    const arret = new AbortController()
    const reponse = registre.demander(CONTEXTE, SUPPRESSION, arret.signal)

    arret.abort()

    await expect(reponse).resolves.toBe('refuser')
    expect(occupes).toEqual([])
    expect(evenements.at(-1)).toEqual({ type: 'accord_resolu', demandeId: 'd1' })
    expect(() => registre.repondre('d1', 'autoriser')).toThrow(/inconnue ou déjà résolue/)
  })

  it('un tour déjà interrompu est refusé sans rien afficher', async () => {
    const { registre, evenements, occupes } = monterRegistre()
    const arret = new AbortController()
    arret.abort()

    await expect(registre.demander(CONTEXTE, SUPPRESSION, arret.signal)).resolves.toBe('refuser')
    expect(evenements).toEqual([])
    expect(occupes).toEqual([])
  })

  it('une annulation après la réponse ne change rien', async () => {
    const { registre, evenements } = monterRegistre()
    const arret = new AbortController()
    const reponse = registre.demander(CONTEXTE, SUPPRESSION, arret.signal)
    registre.repondre('d1', 'autoriser')
    arret.abort()

    await expect(reponse).resolves.toBe('autoriser')
    expect(evenements.filter((e) => e.type === 'accord_resolu')).toHaveLength(1)
  })

  it('garde plusieurs demandes en attente, chacune avec sa réponse', async () => {
    const { registre } = monterRegistre()
    const signal = new AbortController().signal
    const premiere = registre.demander(CONTEXTE, SUPPRESSION, signal)
    const seconde = registre.demander({ ...CONTEXTE, agentId: 'marc' }, INTERFACE, signal)

    expect(registre.enAttente().map((d) => d.agentId)).toEqual(['lea', 'marc'])
    registre.repondre('d2', 'autoriser_pour_le_tour')
    registre.repondre('d1', 'refuser')

    await expect(premiere).resolves.toBe('refuser')
    await expect(seconde).resolves.toBe('autoriser_pour_le_tour')
  })
})

describe('réponses invalides', () => {
  it('refuse une demande inconnue', () => {
    const { registre } = monterRegistre()
    expect(() => registre.repondre('inconnue', 'autoriser')).toThrow(
      "La demande d'accord inconnue n'attend plus de réponse : elle est inconnue ou déjà résolue."
    )
  })

  it('refuse de répondre deux fois', async () => {
    const { registre } = monterRegistre()
    const reponse = registre.demander(CONTEXTE, SUPPRESSION, new AbortController().signal)
    registre.repondre('d1', 'autoriser')
    await reponse
    expect(() => registre.repondre('d1', 'refuser')).toThrow(/déjà résolue/)
  })

  it('« autoriser pour le tour » n’existe que pour l’interface, et la demande reste ouverte', () => {
    const { registre } = monterRegistre()
    void registre.demander(CONTEXTE, SUPPRESSION, new AbortController().signal)
    expect(() => registre.repondre('d1', 'autoriser_pour_le_tour')).toThrow(
      "« Autoriser pour le tour » ne vaut que pour une modification d'interface."
    )
    expect(registre.enAttente()).toHaveLength(1)
  })

  it('refuse une réponse hors contrat venue de la fenêtre', () => {
    const { registre } = monterRegistre()
    void registre.demander(CONTEXTE, SUPPRESSION, new AbortController().signal)
    expect(() => registre.repondre('d1', 'oui' as never)).toThrow(/Réponse d'accord inconnue/)
    expect(registre.enAttente()).toHaveLength(1)
  })

  it('rend des copies : modifier la liste ne touche pas les demandes', () => {
    const { registre } = monterRegistre()
    void registre.demander(CONTEXTE, SUPPRESSION, new AbortController().signal)
    const [copie] = registre.enAttente()
    copie.motif = 'interface_hors_mission'
    expect(() => registre.repondre('d1', 'autoriser_pour_le_tour')).toThrow()
  })
})
