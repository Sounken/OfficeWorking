import { describe, expect, it } from 'vitest'
import {
  environnementDeSeance,
  fenetreDuModele,
  fenetreEffective,
  jetonsDeLAppel,
  PLAFOND_CONTEXTE,
  VARIABLE_FENETRE_COMPACTAGE
} from './contexte'

describe('jetonsDeLAppel', () => {
  it('additionne entrÃ©e, sortie, cache lu et cache crÃ©Ã©', () => {
    expect(
      jetonsDeLAppel({
        input_tokens: 10,
        output_tokens: 200,
        cache_read_input_tokens: 40000,
        cache_creation_input_tokens: 1500
      })
    ).toBe(41710)
  })

  it('compte zÃ©ro pour un cache absent ou nul', () => {
    expect(
      jetonsDeLAppel({ input_tokens: 5, output_tokens: 7, cache_read_input_tokens: null })
    ).toBe(12)
  })
})

describe('fenetreDuModele', () => {
  const parModele = { sonnet: { contextWindow: 200000 }, vide: { contextWindow: 0 } }

  it('rend la fenÃªtre du modÃ¨le du dernier appel quand elle est sous le plafond', () => {
    expect(fenetreDuModele('sonnet', parModele)).toBe(200000)
  })

  it('plafonne la fenÃªtre Ã  300 000 pour un modÃ¨le Ã  1 000 000', () => {
    expect(fenetreDuModele('opus', { opus: { contextWindow: 1_000_000 } })).toBe(300_000)
  })

  it("rend null sans modÃ¨le, pour un modÃ¨le inconnu ou une fenÃªtre nulle : rien n'est inventÃ©", () => {
    expect(fenetreDuModele(null, parModele)).toBeNull()
    expect(fenetreDuModele('autre', parModele)).toBeNull()
    expect(fenetreDuModele('vide', parModele)).toBeNull()
  })
})

describe('fenetreEffective', () => {
  it('est le minimum de la fenÃªtre du modÃ¨le et du plafond', () => {
    expect(PLAFOND_CONTEXTE).toBe(300_000)
    expect(fenetreEffective(1_000_000)).toBe(300_000)
    expect(fenetreEffective(300_000)).toBe(300_000)
    expect(fenetreEffective(200_000)).toBe(200_000)
  })
})

describe('environnementDeSeance', () => {
  it('transmet le seuil de compactage Ã  Claude Code', () => {
    expect(VARIABLE_FENETRE_COMPACTAGE).toBe('CLAUDE_CODE_AUTO_COMPACT_WINDOW')
    expect(environnementDeSeance({})[VARIABLE_FENETRE_COMPACTAGE]).toBe('300000')
  })

  it("garde l'environnement de l'application et remplace un seuil dÃ©jÃ  posÃ©, sans rien ajouter d'autre", () => {
    const env = environnementDeSeance({
      PATH: 'C:/bin',
      CLAUDE_CODE_AUTO_COMPACT_WINDOW: '1000000'
    })
    expect(env).toEqual({ PATH: 'C:/bin', CLAUDE_CODE_AUTO_COMPACT_WINDOW: '300000' })
  })

  it("ne modifie pas l'objet reÃ§u", () => {
    const base = { PATH: 'x' }
    environnementDeSeance(base)
    expect(base).toEqual({ PATH: 'x' })
  })
})
