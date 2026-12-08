import { describe, expect, it } from 'vitest'
import {
  COMPOSITION_ECHANGES_MAX,
  COMPOSITION_TEXTE_MAX,
  type AgentDeDepart
} from '@shared/contrat'
import { echangesValides, propositionRetenue } from './composition'

function agent(id: string, estChef = false): AgentDeDepart {
  return { id, nom: id, role: 'Rôle', description: 'Quand.', teinte: 'bleu', estChef }
}

const departs = [agent('claude', true), agent('kelly'), agent('tom')]

describe('proposition du chef au premier lancement', () => {
  it("ajoute toujours le chef et suit l'ordre de l'équipe de départ, sans doublon", () => {
    expect(propositionRetenue(['tom', 'tom'], departs)).toEqual(['claude', 'tom'])
    expect(propositionRetenue([], departs)).toEqual(['claude'])
  })

  it('refuse un agent qui n’est pas dans l’équipe de départ', () => {
    expect(() => propositionRetenue(['tom', 'pirate'], departs)).toThrow(/pirate/)
  })
})

describe('discussion reçue de la fenêtre', () => {
  it('accepte une discussion qui finit par la personne', () => {
    const echanges = [
      { auteur: 'utilisateur', texte: ' Je suis comptable. ' },
      { auteur: 'chef', texte: 'Seul ?' },
      { auteur: 'utilisateur', texte: 'Oui.' }
    ]
    expect(echangesValides(echanges)[0]).toEqual({
      auteur: 'utilisateur',
      texte: 'Je suis comptable.'
    })
  })

  it('refuse une discussion vide, trop longue, mal formée ou qui finit par le chef', () => {
    const message = { auteur: 'utilisateur', texte: 'a' }
    expect(() => echangesValides([])).toThrow()
    expect(() => echangesValides('texte')).toThrow()
    expect(() => echangesValides(Array(COMPOSITION_ECHANGES_MAX + 1).fill(message))).toThrow()
    expect(() =>
      echangesValides([{ auteur: 'utilisateur', texte: 'a'.repeat(COMPOSITION_TEXTE_MAX + 1) }])
    ).toThrow()
    expect(() => echangesValides([{ auteur: 'systeme', texte: 'a' }])).toThrow()
    expect(() => echangesValides([{ auteur: 'utilisateur', texte: '  ' }])).toThrow()
    expect(() => echangesValides([message, { auteur: 'chef', texte: 'b' }])).toThrow()
  })
})
