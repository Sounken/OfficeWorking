import { describe, expect, it } from 'vitest'
import { nomModele } from './modeles'

describe('nomModele', () => {
  it('donne la famille et la version, sans la date ni l’option', () => {
    expect(nomModele('claude-opus-4-5-20251101')).toBe('Opus 4.5')
    expect(nomModele('claude-opus-4-20250514')).toBe('Opus 4')
    expect(nomModele('claude-fable-5-2')).toBe('Fable 5.2')
    expect(nomModele('claude-sonnet-5-5[1m]')).toBe('Sonnet 5.5')
    expect(nomModele('claude-3-5-sonnet-20241022')).toBe('Sonnet 3.5')
  })

  it('laisse tel quel un identifiant d’une autre forme', () => {
    expect(nomModele('gpt-4o')).toBe('gpt-4o')
    expect(nomModele('')).toBe('')
  })
})
