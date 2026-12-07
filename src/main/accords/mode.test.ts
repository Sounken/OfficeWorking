import { describe, expect, it } from 'vitest'
import { origineDeLaDemande, suiteSelonLeMode } from './mode'

describe('origine d’une demande d’accord', () => {
  it('vient de l’application quand Claude Code ne donne pas de raison, ou redonne la sienne', () => {
    expect(origineDeLaDemande(undefined, undefined, false)).toBe('application')
    expect(origineDeLaDemande(undefined, 'Suppression de notes.txt', false)).toBe('application')
    expect(origineDeLaDemande('Suppression de notes.txt', 'Suppression de notes.txt', false)).toBe(
      'application'
    )
  })

  it('vient du poste quand la raison n’est pas celle de l’application', () => {
    expect(origineDeLaDemande('Commande à confirmer', undefined, false)).toBe('poste')
  })

  it('vient du poste pour une action sensible que le poste soumet lui aussi à accord', () => {
    expect(origineDeLaDemande('Commande à confirmer', 'Suppression de notes.txt', false)).toBe(
      'poste'
    )
    expect(origineDeLaDemande('Suppression de notes.txt', 'Suppression de notes.txt', true)).toBe(
      'poste'
    )
    expect(origineDeLaDemande(undefined, undefined, true)).toBe('poste')
  })
})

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
