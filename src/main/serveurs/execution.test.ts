import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Serveur } from '@shared/contrat'

vi.mock('../accords/accords', () => ({ demanderAccordToujours: vi.fn(), demanderAccord: vi.fn() }))
vi.mock('./coffre', () => ({ trouverServeurParNom: vi.fn(), dechiffrerMotDePasse: () => 'secret' }))
vi.mock('./journal', () => ({ journalDesCommandes: { ajouter: vi.fn() } }))
vi.mock('./ssh', () => ({ executerSurServeur: vi.fn() }))

import { demanderAccordToujours } from '../accords/accords'
import { trouverServeurParNom } from './coffre'
import { executerPourAgent } from './execution'
import { journalDesCommandes } from './journal'
import { executerSurServeur } from './ssh'

const contexte = { agentId: 'claude', projetId: 'p1', filId: 'f1', missionId: null }
const serveur: Serveur = {
  id: 's1',
  nom: 'Essai',
  hote: 'serveur.exemple',
  port: 22,
  empreinte: `SHA256:${'a'.repeat(43)}`,
  comptes: [{ id: 'c1', utilisateur: 'agent' }]
}
const demande = {
  serveur: 'essai',
  compte: null,
  commande: 'uptime',
  raison: 'Voir\nla charge.',
  delaiMs: 1000
}
const lancer = (changement = {}): ReturnType<typeof executerPourAgent> =>
  executerPourAgent(contexte, { ...demande, ...changement }, new AbortController().signal)

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(trouverServeurParNom).mockReturnValue(serveur)
  vi.mocked(demanderAccordToujours).mockResolvedValue('autoriser')
  vi.mocked(executerSurServeur).mockResolvedValue({
    sortie: 'ok',
    erreurs: '',
    codeRetour: 0,
    arret: null
  })
})

describe('commande d’un agent sur un serveur', () => {
  it('montre la commande exacte, attend l’accord, puis l’exécute et la consigne', async () => {
    await lancer()
    const objet = vi.mocked(demanderAccordToujours).mock.calls[0][1]
    expect(objet).toEqual({
      motif: 'serveur',
      resume: 'Sur « Essai », compte agent : Voir la charge.',
      detail: 'uptime'
    })
    expect(vi.mocked(executerSurServeur).mock.calls[0].slice(1, 3)).toEqual([
      { utilisateur: 'agent', motDePasse: 'secret' },
      'uptime'
    ])
    expect(journalDesCommandes.ajouter).toHaveBeenCalledWith(
      expect.objectContaining({
        compte: 'agent',
        commande: 'uptime',
        issue: 'terminee',
        codeRetour: 0
      })
    )
  })

  it('un refus n’ouvre aucune session et se consigne', async () => {
    vi.mocked(demanderAccordToujours).mockResolvedValue('refuser')
    await expect(lancer()).rejects.toThrow('a refusé')
    expect(executerSurServeur).not.toHaveBeenCalled()
    expect(journalDesCommandes.ajouter).toHaveBeenCalledWith(
      expect.objectContaining({ issue: 'refusee', codeRetour: null })
    )
  })

  it('un appel annulé pendant l’attente n’est pas noté comme un refus', async () => {
    vi.mocked(demanderAccordToujours).mockResolvedValue('refuser')
    const annule = executerPourAgent(contexte, demande, AbortSignal.abort())
    await expect(annule).rejects.toThrow('sans réponse')
    expect(executerSurServeur).not.toHaveBeenCalled()
    expect(journalDesCommandes.ajouter).toHaveBeenCalledWith(
      expect.objectContaining({ issue: 'sans_reponse' })
    )
  })

  it('rend le résultat d’une commande lancée même si le journal ne s’écrit pas', async () => {
    const consigne = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    vi.mocked(journalDesCommandes.ajouter).mockImplementationOnce(() => {
      throw new Error('disque plein')
    })
    await expect(lancer()).resolves.toMatchObject({ codeRetour: 0 })
    consigne.mockRestore()
  })

  it('serveur inconnu, identité non reconnue ou commande illisible : pas même de demande', async () => {
    await expect(lancer({ commande: 'ls\u202E' })).rejects.toThrow()
    vi.mocked(trouverServeurParNom).mockReturnValue(null)
    await expect(lancer()).rejects.toThrow("n'existe pas")
    vi.mocked(trouverServeurParNom).mockReturnValue({ ...serveur, empreinte: null })
    await expect(lancer()).rejects.toThrow('reconnue')
    expect(demanderAccordToujours).not.toHaveBeenCalled()
  })

  it('avec plusieurs comptes, l’agent doit dire lequel, et l’utilisateur le lit', async () => {
    const comptes = [...serveur.comptes, { id: 'c2', utilisateur: 'service' }]
    vi.mocked(trouverServeurParNom).mockReturnValue({ ...serveur, comptes })
    await expect(lancer()).rejects.toThrow('agent, service')
    await expect(lancer({ compte: 'root' })).rejects.toThrow('agent, service')
    expect(demanderAccordToujours).not.toHaveBeenCalled()
    await lancer({ compte: 'service' })
    expect(vi.mocked(demanderAccordToujours).mock.calls[0][1].resume).toContain('compte service')
    expect(vi.mocked(executerSurServeur).mock.calls[0][1].utilisateur).toBe('service')
  })

  it('l’accord ne vaut plus si le serveur a changé pendant l’attente', async () => {
    vi.mocked(trouverServeurParNom)
      .mockReturnValueOnce(serveur)
      .mockReturnValueOnce({ ...serveur, comptes: [{ id: 'c2', utilisateur: 'agent' }] })
    await expect(lancer()).rejects.toThrow('modifié')
    expect(executerSurServeur).not.toHaveBeenCalled()
  })
})
