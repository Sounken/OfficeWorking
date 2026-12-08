import { describe, expect, it } from 'vitest'
import { messageErreur, moteurEnRetard } from './erreurs'

describe('messageErreur', () => {
  it("retire l'enrobage d'Electron et le nom de la classe d'erreur", () => {
    expect(
      messageErreur(new Error("Error invoking remote method 'fils:envoyer': Error: Projet absent."))
    ).toBe('Projet absent.')
    expect(
      messageErreur(
        new Error(
          "Error invoking remote method 'connexions:enregistrer': ErreurConnexion: Le nom de la connexion est obligatoire."
        )
      )
    ).toBe('Le nom de la connexion est obligatoire.')
  })

  it('garde un message sans enrobage tel quel', () => {
    expect(messageErreur(new Error('Le nom est trop long.'))).toBe('Le nom est trop long.')
  })

  it("rend une phrase neutre quand ce n'est pas une erreur", () => {
    expect(messageErreur('texte')).toBe("L'opération n'a pas abouti.")
  })
})

describe('moteurEnRetard', () => {
  it("reconnaît un appel que la passerelle chargée n'offre pas", () => {
    expect(
      moteurEnRetard(new TypeError('window.bureau.equipe.aComposer is not a function'))
    ).toBe(true)
  })

  it("ne confond pas une autre erreur avec un moteur en retard", () => {
    expect(moteurEnRetard(new TypeError('x.map is not a function'))).toBe(false)
    expect(moteurEnRetard(new Error('Projet absent.'))).toBe(false)
    expect(moteurEnRetard('window.bureau.equipe.aComposer is not a function')).toBe(false)
  })
})
