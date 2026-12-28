import { describe, expect, it } from 'vitest'
import type { Agent, ModeAccord } from '@shared/contrat'
import { composerConsignes, consigneAccords } from './consignes'

function agent(id: string, nom: string): Agent {
  return {
    id,
    nom,
    role: 'Rôle',
    description: 'Description.',
    consignes: 'Consigne.',
    modele: 'opus',
    effort: 'high',
    teinte: 'vert',
    estChef: false,
    connaissances: [],
    skills: [],
    lectureSeule: false
  }
}

const equipe = [agent('lea', 'Léa'), agent('jim', 'Jim')]

function travail(mode: ModeAccord): string {
  return composerConsignes(equipe[0], equipe, 'travail', null, [], mode)
}

describe('consignes sur les accords, selon le mode', () => {
  it('automatique : tout part, seuls les refus nets restent', () => {
    const texte = consigneAccords('automatique')
    expect(texte).toContain("partent sans demande d'accord")
    expect(texte).toContain("dossier de données de l'application")
    expect(texte).toContain('configuration de Claude Code')
    expect(texte).toContain("écriture par l'outil de base")
    expect(texte).toContain('ne se contourne par aucun autre moyen')
    expect(texte).not.toContain('Trois familles')
  })

  it('tout sauf sensible : les trois familles attendent l’accord', () => {
    const texte = consigneAccords('tout_sauf_sensible')
    expect(texte).toContain("Trois familles d'actions attendent l'accord")
    expect(texte).toContain('supprimer')
    expect(texte).toContain('base de données')
    expect(texte).toContain("fichier d'interface sans qu'il l'ait demandé")
    expect(texte).toContain('Le reste part sans demande')
    expect(texte).toContain('ne se contourne par aucun autre moyen')
  })

  it('demander : chaque action attend l’accord', () => {
    const texte = consigneAccords('demander')
    expect(texte).toContain("Chaque action attend l'accord")
    expect(texte).not.toContain('Trois familles')
    expect(texte).not.toContain('partent sans demande')
    expect(texte).toContain('ne se contourne par aucun autre moyen')
  })

  it('les trois textes sont différents et courts', () => {
    const textes = (['automatique', 'tout_sauf_sensible', 'demander'] as const).map(consigneAccords)
    expect(new Set(textes).size).toBe(3)
    for (const texte of textes) expect(texte.length).toBeLessThan(500)
  })
})

describe('règles de travail composées', () => {
  it('reprennent le texte du mode demandé, et lui seul', () => {
    expect(travail('automatique')).toContain(consigneAccords('automatique'))
    expect(travail('demander')).toContain(consigneAccords('demander'))
    expect(travail('demander')).not.toContain(consigneAccords('automatique'))
    expect(travail('tout_sauf_sensible')).toContain(consigneAccords('tout_sauf_sensible'))
  })

  it('un autre mode change le texte composé (il n’atteint qu’un fil neuf : le prompt d’un fil en cours est figé)', () => {
    const avant = travail('automatique')
    const apres = travail('demander')
    expect(avant).not.toBe(apres)
  })

  it('fixent le compte rendu court et les notes rares', () => {
    const texte = travail('automatique')
    expect(texte).toContain('10 lignes au plus')
    expect(texte).toContain('Fait / Preuve')
    expect(texte).toContain('Non vérifié / À décider')
    expect(texte).toContain('dernières lignes brutes')
    expect(texte).toContain('gros besoin ou un gros changement')
  })

  it('ne parlent des outils des bases et des serveurs qu’à l’agent qui les a', () => {
    expect(travail('automatique')).toContain('mcp__bases__lire')
    expect(travail('automatique')).toContain('mcp__serveurs__executer')
    const lecteur = { ...equipe[0], lectureSeule: true }
    const texte = composerConsignes(lecteur, equipe, 'travail', null, [], 'automatique')
    expect(texte).not.toContain('mcp__bases__lire')
    expect(texte).not.toContain('mcp__serveurs__executer')
    expect(texte).toContain('- Notes de suivi')
  })

  it('ne parlent des sous-agents qu’à l’agent qui peut en lancer', () => {
    expect(travail('automatique')).toContain('Sous-agents (outil `Agent`)')
    const lecteur = { ...equipe[0], lectureSeule: true }
    const texte = composerConsignes(lecteur, equipe, 'travail', null, [], 'automatique')
    expect(texte).not.toContain('Sous-agents')
    expect(texte).toContain('- Compte rendu')
  })

  it('n’apparaissent pas dans une discussion', () => {
    const discussion = composerConsignes(equipe[0], equipe, 'discussion', null, [], 'demander')
    expect(discussion).not.toContain("Règles de l'application")
  })
})
