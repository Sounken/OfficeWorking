import { describe, expect, it } from 'vitest'
import { fenetreDuModele, jetonsDeLAppel } from './contexte'

describe('jetonsDeLAppel', () => {
  it('additionne entrée, sortie, cache lu et cache créé', () => {
    expect(
      jetonsDeLAppel({
        input_tokens: 10,
        output_tokens: 200,
        cache_read_input_tokens: 40000,
        cache_creation_input_tokens: 1500
      })
    ).toBe(41710)
  })

  it('compte zéro pour un cache absent ou nul', () => {
    expect(
      jetonsDeLAppel({ input_tokens: 5, output_tokens: 7, cache_read_input_tokens: null })
    ).toBe(12)
  })
})

describe('fenetreDuModele', () => {
  const parModele = { sonnet: { contextWindow: 200000 }, vide: { contextWindow: 0 } }

  it('rend la fenêtre du modèle du dernier appel', () => {
    expect(fenetreDuModele('sonnet', parModele)).toBe(200000)
  })

  it("rend null sans modèle, pour un modèle inconnu ou une fenêtre nulle : rien n'est inventé", () => {
    expect(fenetreDuModele(null, parModele)).toBeNull()
    expect(fenetreDuModele('autre', parModele)).toBeNull()
    expect(fenetreDuModele('vide', parModele)).toBeNull()
  })
})
