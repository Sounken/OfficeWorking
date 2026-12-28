import { expect, it, vi } from 'vitest'

vi.mock('../equipe/etats', () => ({ occuper: () => ({ liberer: () => undefined }) }))
vi.mock('../noyau/diffusion', () => ({ diffuser: vi.fn() }))
vi.mock('../reglages/reglages', () => ({ lireReglages: () => ({ modeAccord: 'automatique' }) }))

import { demanderAccord, serviceAccords } from './accords'

const contexte = { agentId: 'claude', projetId: 'p1', filId: 'f1', missionId: null }
const objet = { motif: 'serveur', resume: 'Sur « Essai »', detail: 'uptime' } as const

it('en mode automatique, une action ordinaire part, une commande sur un serveur attend', async () => {
  const signal = new AbortController().signal
  const ordinaire = { ...objet, motif: 'suppression' } as const
  await expect(demanderAccord(contexte, ordinaire, signal)).resolves.toBe('autoriser')

  const reponse = demanderAccord(contexte, objet, signal)
  const [demande] = await serviceAccords.enAttente()
  expect(demande).toMatchObject({ motif: 'serveur', detail: 'uptime' })
  // Pas d'accord global pour le reste du tour.
  await expect(serviceAccords.repondre(demande.id, 'autoriser_pour_le_tour')).rejects.toThrow()
  await serviceAccords.repondre(demande.id, 'refuser')
  await expect(reponse).resolves.toBe('refuser')
})
