import { describe, expect, it } from 'vitest'
import type { Agent } from '@shared/contrat'
import { designerAgent } from './prenoms'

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

describe('désigner un agent par son prénom', () => {
  const equipe = [agent('claude', 'Claude'), agent('lea', 'Léa'), agent('ines', 'Inès')]

  it('ignore la casse, les accents, les espaces autour et le « @ » devant', () => {
    for (const prenom of ['Léa', 'lea', 'LEA', ' @Léa ', '@lea']) {
      expect(designerAgent(prenom, equipe).agent?.id).toBe('lea')
    }
    expect(designerAgent('INES', equipe).agent?.id).toBe('ines')
  })

  it('refuse un prénom inconnu en listant les prénoms valides', () => {
    expect(designerAgent('Paul', equipe)).toEqual({
      agent: null,
      erreur: "Aucun agent ne s'appelle « Paul ». Prénoms de l'équipe : Claude, Léa, Inès."
    })
  })

  it('ne prend pas un début de prénom pour le prénom', () => {
    expect(designerAgent('Le', equipe).agent).toBeNull()
  })
})
