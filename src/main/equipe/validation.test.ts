import { describe, expect, it } from 'vitest'
import type { Agent } from '@shared/contrat'
import { erreurAgent, erreurSuppression, normaliserAgent } from './validation'

function agent(id: string, nom: string, estChef = false): Agent {
  return {
    id,
    nom,
    role: 'Rôle',
    description: 'Quand faire appel à lui.',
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

const equipe = [agent('claude', 'Claude', true), agent('lea', 'Léa')]

describe('validation d’un agent', () => {
  it('ne garde pas les avertissements renvoyés par la fenêtre avec la fiche', () => {
    const recu = { ...agent('lea', ' Léa '), avertissements: ['ancien'] }
    const normalise = normaliserAgent(recu)
    expect(normalise).not.toHaveProperty('avertissements')
    expect(normalise.nom).toBe('Léa')
  })

  it('refuse la lecture seule pour le chef d’équipe, repéré par son rôle ou son identifiant', () => {
    expect(erreurAgent({ ...agent('claude', 'Claude', true), lectureSeule: true }, equipe)).toMatch(
      /chef d'équipe : il ne peut pas être en lecture seule/
    )
    // Même sans le drapeau de chef : l'identifiant `claude` suffit.
    expect(erreurAgent({ ...agent('claude', 'Claude'), lectureSeule: true }, [])).toMatch(
      /lecture seule/
    )
    expect(erreurAgent({ ...agent('oscar', 'Oscar'), lectureSeule: true }, equipe)).toBeNull()
  })

  it('accepte un nouvel agent valable et la modification d’un existant', () => {
    expect(erreurAgent(agent('hugo-2', 'Hugo'), equipe)).toBeNull()
    expect(erreurAgent({ ...agent('lea', 'Léa'), role: 'Designer' }, equipe)).toBeNull()
  })

  it('refuse un identifiant hors minuscules, chiffres et tirets', () => {
    for (const id of ['Hugo', 'hugo_2', '-hugo', '../hugo', '']) {
      expect(erreurAgent(agent(id, 'Hugo'), equipe)).toMatch(
        /minuscules, des chiffres et des tirets/
      )
    }
  })

  it('refuse une connaissance dont le nom ne peut pas être un nom de fichier sûr', () => {
    const averti = { ...agent('hugo', 'Hugo'), connaissances: ['clinique'] }
    expect(erreurAgent(averti, equipe)).toBeNull()
    for (const nom of ['../reglages', 'Clinique', 'a/b', '']) {
      expect(erreurAgent({ ...averti, connaissances: [nom] }, equipe)).toMatch(/La connaissance/)
    }
  })

  it('refuse une skill qui n’a pas la forme « nom » ou « plugin:nom »', () => {
    const outille = {
      ...agent('hugo', 'Hugo'),
      skills: ['CSTH-revue-code', 'frontend-design:frontend-design']
    }
    expect(erreurAgent(outille, equipe)).toBeNull()
    for (const nom of ['a b', 'a:b:c', ':b', 'a/b', '']) {
      expect(erreurAgent({ ...outille, skills: [nom] }, equipe)).toMatch(/La skill/)
    }
  })

  it('refuse un prénom vide, avec espace, ou déjà pris sans tenir compte des accents ni de la casse', () => {
    expect(erreurAgent(agent('hugo', ''), equipe)).toBe('Le prénom est obligatoire.')
    expect(erreurAgent(agent('hugo', 'Jean Paul'), equipe)).toMatch(/ne doit pas contenir d'espace/)
    expect(erreurAgent(agent('lea-2', 'LEA'), equipe)).toBe(
      "Le prénom « LEA » est déjà pris dans l'équipe."
    )
  })

  it('refuse un modèle hors liste, Haiku compris', () => {
    const haiku = { ...agent('hugo', 'Hugo'), modele: 'haiku' } as unknown as Agent
    expect(erreurAgent(haiku, equipe)).toMatch(/« haiku » n'est pas proposé/)
  })

  it('refuse un effort inconnu', () => {
    const inconnu = { ...agent('hugo', 'Hugo'), effort: 'ultra' } as unknown as Agent
    expect(erreurAgent(inconnu, equipe)).toBe(
      "L'effort « ultra » n'existe pas ; choisir low, medium, high, xhigh, max."
    )
    expect(erreurAgent({ ...agent('hugo', 'Hugo'), effort: 'max' }, equipe)).toBeNull()
  })

  it('garde exactement un chef : ni second chef, ni destitution', () => {
    expect(erreurAgent(agent('hugo', 'Hugo', true), equipe)).toBe(
      "Claude est déjà le chef d'équipe : il ne peut y en avoir qu'un."
    )
    expect(erreurAgent(agent('claude', 'Claude', false), equipe)).toBe(
      "Claude est le chef d'équipe : il ne peut pas être destitué."
    )
  })

  it('interdit de supprimer le chef ou un agent inconnu', () => {
    expect(erreurSuppression('claude', equipe)).toMatch(/ne peut pas être supprimé/)
    expect(erreurSuppression('inconnu', equipe)).toBe("Cet agent n'existe pas dans l'équipe.")
    expect(erreurSuppression('lea', equipe)).toBeNull()
  })
})
