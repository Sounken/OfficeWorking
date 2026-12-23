import { describe, expect, it } from 'vitest'
import { figurantsPour } from './figurants'

const ids = (equipe: { id: string; nom: string }[], postes = 19): string[] =>
  figurantsPour(equipe, postes).map((f) => f.id)

describe('figurants du bureau', () => {
  it("remplit le bureau autour de l'équipe", () => {
    const equipe = ['Claude', 'Jim'].map((nom) => ({ id: nom.toLowerCase(), nom }))
    expect(ids(equipe)).toEqual(['andy', 'dwight', 'kelly', 'kevin', 'pam', 'tom'])
  })

  it("s'efface devant un agent du même prénom, quel que soit son identifiant", () => {
    expect(ids([{ id: 'pam-2', nom: 'Pam' }])).not.toContain('pam')
  })

  it('ne prend jamais le poste d’un agent', () => {
    const equipe = Array.from({ length: 18 }, (_, i) => ({ id: `a${i}`, nom: `Agent${i}` }))
    expect(ids(equipe)).toHaveLength(1)
    expect(ids(equipe, 17)).toEqual([])
  })
})
