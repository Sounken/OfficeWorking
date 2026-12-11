import { describe, expect, it } from 'vitest'
import type { Agent } from '@shared/contrat'
import { avecArretsDeMission, regrouperRetours, titreDepuisTexte, validerSalon } from './regles'

describe('retours de mission regroupés pour relancer un fil', () => {
  it('garde l’ordre d’arrivée, après une consigne pour l’agent', () => {
    const texte = regrouperRetours(['Mission « A » livrée.', 'Mission « B » en échec.'])
    const parties = texte.split('\n\n---\n\n')
    expect(parties).toHaveLength(3)
    expect(parties[0]).toContain('2 retours de mission')
    expect(parties.slice(1)).toEqual(['Mission « A » livrée.', 'Mission « B » en échec.'])
  })

  it('annonce un retour seul au singulier', () => {
    expect(regrouperRetours(['Mission « A » livrée.'])).toMatch(/^Retour de mission/)
  })

  it('refuse une file vide', () => {
    expect(() => regrouperRetours([])).toThrow()
  })
})

describe('arrêts de mission joints au message suivant', () => {
  it('laisse le message tel quel sans arrêt', () => {
    expect(avecArretsDeMission([], 'reprends')).toBe('reprends')
  })

  it('annonce les arrêts dans leur ordre, avant le message', () => {
    expect(avecArretsDeMission(['Mission A arrêtée.', 'Mission B arrêtée.'], 'reprends')).toBe(
      "Message de l'application : Mission A arrêtée.\n\n---\n\nMessage de l'application : Mission B arrêtée.\n\n---\n\nreprends"
    )
  })
})

describe('titre d’un fil', () => {
  it('garde un texte court tel quel, sur une ligne', () => {
    expect(titreDepuisTexte('  Corrige le\nbouton   Enregistrer ')).toBe(
      'Corrige le bouton Enregistrer'
    )
  })

  it('coupe un texte long au dernier mot, 60 caractères au plus', () => {
    const titre = titreDepuisTexte(
      'Peux-tu regarder pourquoi la liste des patients ne se met plus à jour après un import ?'
    )
    expect(titre).toBe('Peux-tu regarder pourquoi la liste des patients ne se met…')
    expect(titre.length).toBeLessThanOrEqual(60)
  })

  it('coupe dans le mot quand le premier mot est trop long pour couper avant', () => {
    const titre = titreDepuisTexte(`Voir ${'x'.repeat(100)}`)
    expect(titre).toHaveLength(60)
    expect(titre.endsWith('…')).toBe(true)
  })
})

function agent(id: string, estChef = false): Agent {
  return {
    id,
    nom: id,
    role: 'Rôle',
    description: 'Description.',
    consignes: '',
    modele: 'opus',
    effort: 'high',
    teinte: 'vert',
    estChef,
    connaissances: [],
    skills: [],
    lectureSeule: false
  }
}

describe('création d’un salon', () => {
  const equipe = [agent('claude', true), agent('hugo'), agent('lea'), agent('tom')]

  it('retire le chef et les doublons des invités', () => {
    expect(validerSalon(' Revue ', ['claude', 'hugo', 'lea', 'hugo'], 8, equipe)).toEqual({
      valide: true,
      titre: 'Revue',
      participants: ['hugo', 'lea']
    })
  })

  it('demande deux invités en plus du chef', () => {
    expect(validerSalon('Revue', ['claude', 'hugo'], 8, equipe)).toMatchObject({ valide: false })
  })

  it('refuse un agent inconnu, un titre vide et un budget hors bornes', () => {
    expect(validerSalon('Revue', ['hugo', 'paul'], 8, equipe)).toEqual({
      valide: false,
      erreur: "L'agent « paul » n'existe pas dans l'équipe."
    })
    expect(validerSalon('  ', ['hugo', 'lea'], 8, equipe)).toMatchObject({ valide: false })
    expect(validerSalon('Revue', ['hugo', 'lea'], 31, equipe)).toMatchObject({ valide: false })
    expect(validerSalon('Revue', ['hugo', 'lea'], 2.5, equipe)).toMatchObject({ valide: false })
  })
})
