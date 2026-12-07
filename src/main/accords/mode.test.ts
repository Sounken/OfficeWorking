import { describe, expect, it } from 'vitest'
import { suiteSelonLeMode } from './mode'

describe('suite d’une action soumise à accord', () => {
  it('ne demande rien en mode automatique', () => {
    expect(suiteSelonLeMode('automatique', 'application')).toBe('partir')
  })

  it('refuse en mode automatique ce qu’un garde-fou du poste a soumis à accord', () => {
    expect(suiteSelonLeMode('automatique', 'poste')).toBe('refuser')
  })

  it('demande dans les deux autres modes, quelle que soit l’origine', () => {
    for (const mode of ['tout_sauf_sensible', 'demander'] as const) {
      expect(suiteSelonLeMode(mode, 'application')).toBe('demander')
      expect(suiteSelonLeMode(mode, 'poste')).toBe('demander')
    }
  })
})
