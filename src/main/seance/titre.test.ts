import { describe, expect, it, vi } from 'vitest'
import { lireTitre } from './titre'

vi.mock('electron', () => ({ app: {} }))

describe('lireTitre', () => {
  it('retire les guillemets et le point que le modèle ajoute', () => {
    expect(lireTitre('« Titres automatiques des fils ».\n')).toBe('Titres automatiques des fils')
    expect(lireTitre('"Refonte du planning"')).toBe('Refonte du planning')
  })

  it("rend null quand il n'y a pas de sujet, ou que ce n'est pas un titre", () => {
    expect(lireTitre('?')).toBeNull()
    expect(lireTitre('')).toBeNull()
    expect(lireTitre('Bien sûr !\nVoici ce que je propose')).toBeNull()
    expect(lireTitre('mot '.repeat(40))).toBeNull()
  })
})
