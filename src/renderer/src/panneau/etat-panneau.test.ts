import { describe, expect, it } from 'vitest'
import { lireEtatPanneau, panneauOuvertSur, sansOnglet } from './etat-panneau'

describe('panneau de droite', () => {
  it("s'ouvre fermé et ne reprend que les onglets gardés", () => {
    const etat = lireEtatPanneau(
      '{"ouvert":true,"elargi":true,"onglet":"terminal","onglets":["changes","inconnu","changes"]}'
    )
    expect(etat).toMatchObject({
      ouvert: false,
      elargi: false,
      onglet: 'terminal',
      onglets: ['changes', 'terminal']
    })
  })

  it("n'est ouvert que sur le fil pour lequel il l'a été", () => {
    const etat = { ...lireEtatPanneau(null), filId: 'a', ouvert: true }
    expect(panneauOuvertSur(etat, 'a')).toBe(true)
    expect(panneauOuvertSur(etat, 'b')).toBe(false)
    expect(panneauOuvertSur(etat, undefined)).toBe(false)
  })

  it("passe au voisin quand l'onglet affiché se ferme, puis au choix d'un outil", () => {
    const etat = { onglets: ['terminal', 'changes', 'page'] as const, onglet: 'changes' as const }
    const un = sansOnglet({ ...etat, onglets: [...etat.onglets] }, 'changes')
    expect(un).toEqual({ onglets: ['terminal', 'page'], onglet: 'page' })
    const deux = sansOnglet(un, 'terminal')
    expect(deux).toEqual({ onglets: ['page'], onglet: 'page' })
    expect(sansOnglet(deux, 'page')).toEqual({ onglets: [], onglet: null })
  })
})
