import { beforeEach, describe, expect, it, vi } from 'vitest'
import { envoiAilleurs } from './etat'

const adresses = vi.hoisted(() => ({ lecture: '', envois: [] as string[] }))
vi.mock('electron', () => ({ app: {} }))
vi.mock('./jetons', () => ({ listerJetons: () => [] }))
vi.mock('../missions/fichiers-touches-acces', () => ({
  filtresDu: async () => [],
  git: async (_: string, args: string[]) =>
    args.includes('--push') ? adresses.envois.join('\n') + '\n' : `${adresses.lecture}\n`
}))

describe('envoi ailleurs que vers le dépôt affiché', () => {
  beforeEach(() => {
    adresses.lecture = 'https://git.exemple/equipe/projet.git'
  })

  it('laisse le même dépôt, lu en https et envoyé en SSH', async () => {
    adresses.envois = ['git@git.exemple:equipe/projet.git']
    expect(await envoiAilleurs('C:/x')).toBeNull()
  })

  it("rend l'adresse d'un autre dépôt, même ajoutée après la bonne", async () => {
    adresses.envois = [adresses.lecture, 'https://autre.exemple/equipe/projet.git']
    expect(await envoiAilleurs('C:/x')).toBe('https://autre.exemple/equipe/projet.git')
    adresses.envois = ['https://git.exemple/autre/projet.git']
    expect(await envoiAilleurs('C:/x')).toBe('https://git.exemple/autre/projet.git')
  })
})
