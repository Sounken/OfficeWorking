import { describe, expect, it } from 'vitest'
import type { Espace } from '@shared/contrat'
import { validerEspace } from './regles'

const design: Espace = { id: 'e1', projetId: 'p1', nom: 'Design', teinte: 'violet', outil: 'page' }

describe('validerEspace', () => {
  it('ramène le nom sur une ligne', () => {
    const { id, ...sansId } = design
    expect(id).toBe('e1')
    expect(validerEspace({ ...sansId, nom: '  Refonte \n design ' }, [])).toEqual({
      valide: true,
      espace: { ...sansId, nom: 'Refonte design' }
    })
  })

  it('refuse un nom déjà pris dans le projet, à la casse et aux accents près', () => {
    const saisie = { projetId: 'p1', nom: 'DÉSIGN', teinte: 'bleu', outil: null } as const
    expect(validerEspace(saisie, [design]).valide).toBe(false)
    expect(validerEspace({ ...saisie, projetId: 'p2' }, [design]).valide).toBe(true)
  })

  it('laisse un espace garder son nom quand on change sa couleur', () => {
    expect(validerEspace({ ...design, teinte: 'bleu' }, [design]).valide).toBe(true)
  })

  it('refuse un nom vide ou trop long, une couleur ou un outil inconnus', () => {
    expect(validerEspace({ ...design, nom: '  ' }, []).valide).toBe(false)
    expect(validerEspace({ ...design, nom: 'x'.repeat(41) }, []).valide).toBe(false)
    expect(validerEspace({ ...design, teinte: 'fluo' as 'bleu' }, []).valide).toBe(false)
    expect(validerEspace({ ...design, outil: 'cafe' as 'page' }, []).valide).toBe(false)
  })
})
