import { describe, expect, it } from 'vitest'
import { phraseDeFermeture } from './fermeture-regles'

describe('phraseDeFermeture', () => {
  it('ne demande rien quand rien ne serait perdu', () => {
    expect(
      phraseDeFermeture({ tours: 0, messages: 0, terminauxDistants: 0, brouillons: 0 })
    ).toBeNull()
  })

  it('dit les tours et les messages qui seraient perdus', () => {
    expect(
      phraseDeFermeture({ tours: 1, messages: 0, terminauxDistants: 0, brouillons: 0 })
    ).toMatch(/Un agent travaille/)
    const phrase = phraseDeFermeture({ tours: 3, messages: 2, terminauxDistants: 1, brouillons: 1 })
    expect(phrase).toMatch(/3 tours/)
    expect(phrase).toMatch(/2 messages/)
    expect(phrase).toMatch(/ouvert sur un serveur/)
    expect(phrase).toMatch(/Un fichier modifié/)
  })
})
