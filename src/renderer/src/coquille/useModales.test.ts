import { describe, expect, it } from 'vitest'
import { sansParametresModale } from './useModales'

describe('sansParametresModale', () => {
  it("n'ôte que les paramètres de la modale", () => {
    const adresse = new URLSearchParams(
      'modale=nouveau-fil&projet=p1&agent=lea&onglet=missions&q=x'
    )
    expect(sansParametresModale(adresse).toString()).toBe('onglet=missions&q=x')
  })

  it("ne touche pas l'adresse d'origine et rend la même chose sans modale", () => {
    const adresse = new URLSearchParams('onglet=missions')
    expect(sansParametresModale(adresse).toString()).toBe('onglet=missions')
    const avecModale = new URLSearchParams('modale=usage&onglet=missions')
    sansParametresModale(avecModale)
    expect(avecModale.get('modale')).toBe('usage')
  })
})
