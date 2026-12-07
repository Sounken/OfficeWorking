import { describe, expect, it } from 'vitest'
import { identifiantDepuisPrenom } from './identifiant-agent'

describe('identifiant tiré d’un prénom', () => {
  it('passe en minuscules, sans accent', () => {
    expect(identifiantDepuisPrenom('Léa')).toBe('lea')
    expect(identifiantDepuisPrenom('Inès')).toBe('ines')
    expect(identifiantDepuisPrenom('Çélestin')).toBe('celestin')
  })

  it('remplace le reste par des tirets, sans tiret au bord ni en double', () => {
    expect(identifiantDepuisPrenom('Jean-Luc')).toBe('jean-luc')
    expect(identifiantDepuisPrenom(" Marie  O'Neil ")).toBe('marie-o-neil')
    expect(identifiantDepuisPrenom('R2D2')).toBe('r2d2')
  })

  it('rend un identifiant vide pour un prénom sans lettre latine', () => {
    expect(identifiantDepuisPrenom('李')).toBe('')
  })
})
