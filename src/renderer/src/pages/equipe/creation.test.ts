import { describe, expect, it } from 'vitest'
import type { Agent } from '@shared/contrat'
import { identifiantNouvelAgent } from './creation'

function agent(id: string, nom: string): Agent {
  return {
    id,
    nom,
    role: 'Rôle',
    description: 'Description.',
    consignes: '',
    modele: 'opus',
    effort: 'high',
    teinte: 'vert',
    estChef: false,
    connaissances: [],
    skills: [],
    lectureSeule: false
  }
}

describe("identifiant d'un agent à créer", () => {
  const equipe = [agent('claude', 'Claude'), agent('jean-luc', 'Jean-Luc')]

  it('tire l’identifiant du prénom saisi', () => {
    expect(identifiantNouvelAgent(' Inès ', equipe)).toEqual({ id: 'ines', erreur: null })
  })

  it('refuse un identifiant déjà porté, même par un autre prénom', () => {
    expect(identifiantNouvelAgent('Jean_Luc', equipe)).toEqual({
      id: null,
      erreur: "L'identifiant « jean-luc » est déjà celui de Jean-Luc : choisissez un autre prénom."
    })
  })

  it('refuse un prénom vide ou sans lettre latine', () => {
    expect(identifiantNouvelAgent('  ', equipe).erreur).toBe('Le prénom est obligatoire.')
    expect(identifiantNouvelAgent('李', equipe).id).toBeNull()
  })
})
