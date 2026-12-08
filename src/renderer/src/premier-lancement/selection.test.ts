import { describe, expect, it } from 'vitest'
import {
  COMPOSITION_ECHANGES_MAX,
  COMPOSITION_TEXTE_MAX,
  type AgentDeDepart,
  type EchangeComposition
} from '@shared/contrat'
import {
  ajouterMessage,
  basculer,
  discussionPleine,
  identifiantsChoisis,
  selectionInitiale,
  selectionProposee
} from './selection'

function agent(id: string, estChef = false): AgentDeDepart {
  return { id, nom: id, role: 'Rôle', description: 'Description', teinte: 'vert', estChef }
}

const DEPARTS = [agent('claude', true), agent('jim'), agent('pam'), agent('kelly')]

describe('sélection', () => {
  it('ne coche que le chef au départ', () => {
    expect([...selectionInitiale(DEPARTS)]).toEqual(['claude'])
  })

  it('coche et décoche un agent', () => {
    const coche = basculer(DEPARTS, selectionInitiale(DEPARTS), 'jim')
    expect([...coche].sort()).toEqual(['claude', 'jim'])
    expect([...basculer(DEPARTS, coche, 'jim')]).toEqual(['claude'])
  })

  it('ne décoche jamais le chef et ignore un identifiant inconnu', () => {
    const initiale = selectionInitiale(DEPARTS)
    expect(basculer(DEPARTS, initiale, 'claude')).toBe(initiale)
    expect(basculer(DEPARTS, initiale, 'personne')).toBe(initiale)
  })

  it('reprend la proposition du chef, chef compris, sans identifiant inconnu', () => {
    const choix = selectionProposee(DEPARTS, ['pam', 'inconnu'])
    expect([...choix].sort()).toEqual(['claude', 'pam'])
  })

  it("enregistre dans l'ordre de la liste, chef en tête", () => {
    const choix = new Set(['kelly', 'jim'])
    expect(identifiantsChoisis(DEPARTS, choix)).toEqual(['claude', 'jim', 'kelly'])
  })
})

describe('discussion avec le chef', () => {
  it('ajoute le message nettoyé', () => {
    const verdict = ajouterMessage([], '  Je suis mandataire.  ')
    expect(verdict).toEqual({
      type: 'ok',
      discussion: [{ auteur: 'utilisateur', texte: 'Je suis mandataire.' }]
    })
  })

  it('refuse un message vide ou trop long', () => {
    expect(ajouterMessage([], '   ')).toEqual({ type: 'vide' })
    expect(ajouterMessage([], 'x'.repeat(COMPOSITION_TEXTE_MAX + 1))).toEqual({
      type: 'trop_long'
    })
    expect(ajouterMessage([], 'x'.repeat(COMPOSITION_TEXTE_MAX)).type).toBe('ok')
  })

  it('refuse un message quand la discussion est pleine', () => {
    const pleine: EchangeComposition[] = Array.from(
      { length: COMPOSITION_ECHANGES_MAX },
      (_, i) => ({ auteur: i % 2 === 0 ? 'utilisateur' : 'chef', texte: 'a' })
    )
    expect(discussionPleine(pleine)).toBe(true)
    expect(ajouterMessage(pleine, 'encore')).toEqual({ type: 'discussion_pleine' })
    expect(discussionPleine(pleine.slice(1))).toBe(false)
  })
})
