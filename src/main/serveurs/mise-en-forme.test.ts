import { describe, expect, it } from 'vitest'
import { mettreEnFormeCommande } from './mise-en-forme'

const rien = { sortie: '', erreurs: '', codeRetour: 0, arret: null }

describe('ce que l’agent lit après une commande', () => {
  it('donne le code de retour et les deux sorties', () => {
    expect(
      mettreEnFormeCommande({ ...rien, sortie: 'ok\n', erreurs: 'gare\n', codeRetour: 2 })
    ).toBe("Code de retour : 2\n\nSortie :\nok\n\nSortie d'erreur :\ngare")
    expect(mettreEnFormeCommande(rien)).toContain("n'a rien affiché")
  })

  it('ne présente jamais une commande arrêtée comme finie', () => {
    const delai = mettreEnFormeCommande({ ...rien, codeRetour: null, arret: 'delai' })
    expect(delai).toContain('Délai dépassé')
    expect(delai).toContain('continue peut-être')
    expect(mettreEnFormeCommande({ ...rien, codeRetour: null, arret: 'annulation' })).toContain(
      'Tour arrêté'
    )
    expect(mettreEnFormeCommande({ ...rien, codeRetour: null })).toContain('sans code de retour')
  })
})
