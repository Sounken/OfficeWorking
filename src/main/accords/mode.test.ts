import { describe, expect, it } from 'vitest'
import { suiteSelonLeMode } from './mode'

describe('suite d’une action soumise à accord', () => {
  it('ne demande rien en mode automatique', () => {
    expect(suiteSelonLeMode('automatique', 'suppression')).toBe('partir')
    expect(suiteSelonLeMode('automatique', 'site')).toBe('partir')
  })

  it('demande toujours pour une commande sur un serveur', () => {
    expect(suiteSelonLeMode('automatique', 'serveur')).toBe('demander')
  })

  it('demande dans les deux autres modes', () => {
    expect(suiteSelonLeMode('tout_sauf_sensible', 'suppression')).toBe('demander')
    expect(suiteSelonLeMode('demander', 'suppression')).toBe('demander')
  })
})
