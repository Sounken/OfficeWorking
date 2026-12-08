import { describe, expect, it } from 'vitest'
import { presentationAgent } from './presentation-agent'

describe('presentationAgent', () => {
  it('ne répète pas le rôle quand la description commence par lui', () => {
    expect(
      presentationAgent({
        role: 'Développeur .NET',
        description: 'Développeur .NET. À solliciter pour une API.'
      })
    ).toBe('Développeur .NET. À solliciter pour une API.')
  })

  it('compare sans tenir compte de la casse ni des accents', () => {
    expect(
      presentationAgent({
        role: 'Redactrice',
        description: 'Rédactrice. À solliciter pour un compte rendu.'
      })
    ).toBe('Rédactrice. À solliciter pour un compte rendu.')
  })

  it('donne le rôle puis la description quand ils diffèrent', () => {
    expect(
      presentationAgent({
        role: "Designer d'interface",
        description: 'Graphiste. À solliciter pour une maquette.'
      })
    ).toBe("Designer d'interface. Graphiste. À solliciter pour une maquette.")
  })

  it('termine toujours par un point, sans le doubler', () => {
    expect(presentationAgent({ role: 'Testeur.', description: 'Cherche ce qui casse' })).toBe(
      'Testeur. Cherche ce qui casse.'
    )
    expect(presentationAgent({ role: 'RSSI', description: 'RSSI, côté gouvernance.' })).toBe(
      'RSSI, côté gouvernance.'
    )
  })

  it('se contente de ce qui existe', () => {
    expect(presentationAgent({ role: '', description: 'Seule la description.' })).toBe(
      'Seule la description.'
    )
    expect(presentationAgent({ role: 'Testeur', description: '' })).toBe('Testeur.')
    expect(presentationAgent({ role: '', description: '' })).toBe('')
  })
})
