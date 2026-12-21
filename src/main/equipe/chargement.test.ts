import { describe, expect, it } from 'vitest'
import type { Agent } from '@shared/contrat'
import { lireEquipe } from './chargement'
import { ecrireFiche } from './fiche'

function agent(id: string, nom: string, estChef = false): Agent {
  return {
    id,
    nom,
    role: 'Rôle',
    description: 'Description.',
    consignes: 'Consigne.',
    modele: 'opus',
    effort: 'high',
    teinte: 'vert',
    estChef,
    connaissances: [],
    skills: [],
    lectureSeule: false
  }
}

const chef = { fichier: 'claude.md', contenu: ecrireFiche(agent('claude', 'Claude', true)) }
const lea = { fichier: 'lea.md', contenu: ecrireFiche(agent('lea', 'Léa')) }
const casse = {
  fichier: 'jim.md',
  contenu: ecrireFiche(agent('jim', 'Jim')).replace('teinte: vert', 'teinte: fuchsia')
}

describe("chargement de l'équipe", () => {
  it('écarte une fiche mal formée et charge les autres', () => {
    const { agents, ecartees } = lireEquipe([chef, casse, lea])
    expect(agents.map((a) => a.id)).toEqual(['claude', 'lea'])
    expect(ecartees).toHaveLength(1)
    expect(ecartees[0].fichier).toBe('jim.md')
    expect(ecartees[0].erreur).toMatch(/teinte.*fuchsia/)
  })

  it('écarte une fiche sans en-tête', () => {
    const { agents, ecartees } = lireEquipe([chef, { fichier: 'vide.md', contenu: 'rien' }])
    expect(agents.map((a) => a.id)).toEqual(['claude'])
    expect(ecartees[0].erreur).toMatch(/ne commence pas/)
  })

  it('bloque, avec un message explicite, quand la fiche du chef est mal formée', () => {
    const chefCasse = {
      fichier: 'claude.md',
      contenu: chef.contenu.replace('model: opus', 'model: haiku')
    }
    expect(() => lireEquipe([chefCasse, lea])).toThrow(
      /fiche du chef d'équipe est mal formée.*haiku/
    )
  })

  it('reconnaît un chef mal formé par sa clé « chef: true », même sous un autre nom', () => {
    const autreChef = {
      fichier: 'patron.md',
      contenu: ecrireFiche(agent('patron', 'Patron', true)).replace('teinte: vert', 'teinte: noir')
    }
    expect(() => lireEquipe([autreChef, lea])).toThrow(/chef d'équipe/)
  })
})
