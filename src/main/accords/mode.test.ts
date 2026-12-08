import { describe, expect, it } from 'vitest'
import { suiteSelonLeMode } from './mode'

describe('suite d’une action soumise à accord', () => {
  it('ne demande rien en mode automatique', () => {
    expect(suiteSelonLeMode('automatique')).toBe('partir')
  })

  it('demande dans les deux autres modes', () => {
    expect(suiteSelonLeMode('tout_sauf_sensible')).toBe('demander')
    expect(suiteSelonLeMode('demander')).toBe('demander')
  })
})
