import { describe, expect, it } from 'vitest'
import { attribuerPostes } from './attribution'
import { echangesDeLEquipe, figurantsPour, occupantsDuBureau, type Occupant } from './figurants'
import { POSTES, REPARTITION_DES_POSTES } from './plan'
import type { Echange } from './simulation'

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

  it('laisse Dwight, figurant, face à Jim, et Ryan au bout', () => {
    const equipe = ['Claude', 'Jim', 'Léa', 'Oscar', 'Ryan'].map((nom): Occupant => ({
      id: nom.toLowerCase(),
      nom,
      role: '',
      teinte: 'vert',
      estChef: nom === 'Claude'
    }))
    const occupants = occupantsDuBureau(equipe, figurantsPour(equipe, POSTES.length))
    expect(occupants).toHaveLength(11)
    const attribution = attribuerPostes(
      occupants.map(({ id, nom }) => ({ id, prenom: nom })),
      REPARTITION_DES_POSTES
    )
    const poste = (id: string): (typeof POSTES)[number] => POSTES[attribution.get(id) ?? -1]
    expect(poste('jim').y).toBe(poste('dwight').y)
    expect(poste('ryan').y).toBeLessThan(poste('jim').y)
  })

  it("ne reprend pas les échanges d'un agent supprimé", () => {
    const echange = (id: string, de: string, vers: string): Echange => ({
      id,
      de,
      vers: { agentId: vers, reponse: '' },
      texte: ''
    })
    const equipe = [{ id: 'claude' }, { id: 'jim' }]
    const echanges = [
      echange('1', 'jim', 'claude'),
      echange('2', 'pam', 'claude'),
      echange('3', 'claude', 'pam')
    ]
    expect(echangesDeLEquipe(echanges, equipe).map((e) => e.id)).toEqual(['1'])
  })
})
