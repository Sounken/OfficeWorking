import { describe, expect, it } from 'vitest'
import { lireEtatPanneau, panneauOuvertSur } from './etat-panneau'

describe('panneau de droite', () => {
  it("s'ouvre fermé et ne reprend que l'onglet gardé", () => {
    const etat = lireEtatPanneau('{"ouvert":true,"elargi":true,"onglet":"terminal"}')
    expect(etat).toMatchObject({ ouvert: false, elargi: false, onglet: 'terminal' })
  })

  it("n'est ouvert que sur le fil pour lequel il l'a été", () => {
    const etat = { ...lireEtatPanneau(null), filId: 'a', ouvert: true }
    expect(panneauOuvertSur(etat, 'a')).toBe(true)
    expect(panneauOuvertSur(etat, 'b')).toBe(false)
    expect(panneauOuvertSur(etat, undefined)).toBe(false)
  })
})
