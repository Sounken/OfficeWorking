import { describe, expect, it } from 'vitest'
import { commandeDuMessage, commandesSuggerees } from './commandes-saisie'

describe('commande de la saisie', () => {
  it('reconnaît /clear, espaces autour tolérés', () => {
    expect(commandeDuMessage('/clear')?.nom).toBe('clear')
    expect(commandeDuMessage('  /clear \n')?.nom).toBe('clear')
  })

  it('laisse partir à l’agent tout le reste', () => {
    expect(commandeDuMessage('/clear tout')).toBeNull()
    expect(commandeDuMessage('/compact')).toBeNull()
    expect(commandeDuMessage('/CLEAR')).toBeNull()
    expect(commandeDuMessage('bonjour /clear')).toBeNull()
  })

  it('suggère /clear dès la barre oblique, pas une fois la commande écrite', () => {
    expect(commandesSuggerees('/')).toHaveLength(1)
    expect(commandesSuggerees('/cl')).toHaveLength(1)
    expect(commandesSuggerees('/clear')).toHaveLength(0)
    expect(commandesSuggerees('/x')).toHaveLength(0)
    expect(commandesSuggerees('bonjour')).toHaveLength(0)
  })
})
