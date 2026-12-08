import { describe, expect, it } from 'vitest'
import type { AuteurCanal, MessageCanal } from '@shared/contrat'
import {
  MESSAGES_GARDES,
  ajouterEnGardantLesDerniers,
  basculerReaction,
  erreurEmoji,
  erreurTexte
} from './regles-canal'

const jim: AuteurCanal = { type: 'agent', agentId: 'jim' }
const pam: AuteurCanal = { type: 'agent', agentId: 'pam' }
const damien: AuteurCanal = { type: 'utilisateur' }

describe('erreurTexte', () => {
  it('accepte une ou deux lignes de 200 caractères au plus', () => {
    expect(erreurTexte('Build vert 👍')).toBeNull()
    expect(erreurTexte('Ligne un\nligne deux')).toBeNull()
    expect(erreurTexte('a'.repeat(200))).toBeNull()
  })

  it('refuse un texte vide ou blanc', () => {
    expect(erreurTexte('')).not.toBeNull()
    expect(erreurTexte('  \n ')).not.toBeNull()
  })

  it('refuse plus de 200 caractères, les emojis comptant pour un', () => {
    expect(erreurTexte('a'.repeat(201))).not.toBeNull()
    expect(erreurTexte('😀'.repeat(200))).toBeNull()
  })

  it('refuse plus de deux lignes', () => {
    expect(erreurTexte('a\nb\nc')).not.toBeNull()
    expect(erreurTexte('a\r\nb\r\nc')).not.toBeNull()
  })

  it('ne compte pas les sauts de ligne de bord', () => {
    expect(erreurTexte('\na\nb\n')).toBeNull()
  })
})

describe('erreurEmoji', () => {
  it('accepte un seul emoji, même composé', () => {
    for (const emoji of ['👍', '❤️', '🇫🇷', '👨‍👩‍👧', '👍🏽']) expect(erreurEmoji(emoji)).toBeNull()
  })

  it('refuse du texte, plusieurs emojis ou rien', () => {
    for (const emoji of ['', 'a', 'ok', '👍👍', '👍 ', '1'])
      expect(erreurEmoji(emoji)).not.toBeNull()
  })
})

describe('basculerReaction', () => {
  it('crée la réaction au premier clic', () => {
    expect(basculerReaction([], '👍', jim)).toEqual([{ emoji: '👍', auteurs: [jim] }])
  })

  it('ajoute un second auteur à la même réaction', () => {
    const reactions = basculerReaction([{ emoji: '👍', auteurs: [jim] }], '👍', damien)
    expect(reactions).toEqual([{ emoji: '👍', auteurs: [jim, damien] }])
  })

  it('retire la réaction au second clic du même auteur, et la ligne si elle se vide', () => {
    const une = basculerReaction([], '👍', jim)
    expect(basculerReaction(une, '👍', jim)).toEqual([])
    const deux = basculerReaction(une, '👍', pam)
    expect(basculerReaction(deux, '👍', jim)).toEqual([{ emoji: '👍', auteurs: [pam] }])
  })

  it("distingue l'utilisateur d'un agent et les emojis entre eux", () => {
    const reactions = basculerReaction([{ emoji: '👍', auteurs: [jim] }], '🎉', jim)
    expect(reactions).toHaveLength(2)
    expect(basculerReaction(reactions, '👍', damien)[0].auteurs).toEqual([jim, damien])
  })
})

describe('ajouterEnGardantLesDerniers', () => {
  it('ne garde que les 200 derniers', () => {
    const message = (n: number): MessageCanal => ({
      id: String(n),
      auteur: jim,
      texte: 'x',
      date: '2026-12-08T10:00:00Z',
      reactions: []
    })
    let liste: MessageCanal[] = []
    for (let n = 0; n < MESSAGES_GARDES + 5; n++)
      liste = ajouterEnGardantLesDerniers(liste, message(n))
    expect(liste).toHaveLength(MESSAGES_GARDES)
    expect(liste[0].id).toBe('5')
    expect(liste.at(-1)?.id).toBe(String(MESSAGES_GARDES + 4))
  })
})
