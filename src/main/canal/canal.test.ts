import { describe, expect, it, vi } from 'vitest'

// Le service du canal touche le disque et Electron : on les remplace pour ne tester que le refus.
const ecrireJson = vi.fn()
vi.mock('../noyau/stockage', () => ({
  cheminDonnees: (...segments: string[]) => segments.join('/'),
  ecrireJson,
  lireJson: (_chemin: string, defaut: unknown) => defaut
}))
vi.mock('../noyau/diffusion', () => ({ diffuser: vi.fn() }))
vi.mock('../projets/registre', () => ({
  projetParId: (id: string) => (id === 'p1' ? { id: 'p1' } : undefined)
}))

const { lireCanal, posterDansLeCanal, reagirDansLeCanal } = await import('./canal')

describe('canal : identifiant de projet', () => {
  it("refuse d'écrire pour un projet inconnu, sans toucher au disque", () => {
    expect(() => posterDansLeCanal('..\reglages', { type: 'utilisateur' }, 'salut')).toThrow(
      "Ce projet n'existe pas"
    )
    expect(() => reagirDansLeCanal('../x', 'm', '👍', { type: 'utilisateur' })).toThrow(
      "Ce projet n'existe pas"
    )
    expect(ecrireJson).not.toHaveBeenCalled()
  })

  it('ne lit rien pour un projet inconnu', () => {
    expect(lireCanal('..\reglages')).toEqual([])
  })

  it('poste pour un projet connu', () => {
    expect(posterDansLeCanal('p1', { type: 'utilisateur' }, 'salut').texte).toBe('salut')
    expect(ecrireJson).toHaveBeenCalledOnce()
  })
})
