import { describe, expect, it } from 'vitest'
import { avatarsParLigne, tailleAvatar } from './avatars-par-ligne'

describe('taille des avatars', () => {
  it('remplit la largeur', () => {
    // 5 x 40 + 4 x 8 = 232
    expect(tailleAvatar(5, 234)).toBe(40)
  })

  it('reste entre la taille de base et le plafond', () => {
    expect(tailleAvatar(2, 234)).toBe(40)
    expect(tailleAvatar(9, 234)).toBe(24)
  })
})

// 8 avatars tiennent dans 220 px (8 x 24 + 7 x 4).
describe('avatars par ligne', () => {
  it('garde une seule ligne quand tout tient', () => {
    expect(avatarsParLigne(6, 220)).toBe(6)
    expect(avatarsParLigne(8, 220)).toBe(8)
  })

  it('équilibre deux lignes sans avatar isolé', () => {
    expect(avatarsParLigne(9, 220)).toBe(5)
    expect(avatarsParLigne(12, 220)).toBe(6)
    expect(avatarsParLigne(15, 220)).toBe(8)
  })

  it('reste valable pour une largeur nulle ou étroite', () => {
    expect(avatarsParLigne(9, 0)).toBe(1)
    expect(avatarsParLigne(9, 60)).toBe(2)
  })
})
