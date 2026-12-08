import { describe, expect, it } from 'vitest'
import type { LigneDifference } from '@shared/contrat'
import { compterChangements, regrouperDifference } from './difference'

const egale = (texte: string): LigneDifference => ({ type: 'egale', texte })
const ajoutee = (texte: string): LigneDifference => ({ type: 'ajoutee', texte })
const retiree = (texte: string): LigneDifference => ({ type: 'retiree', texte })

function egales(nombre: number, prefixe = 'l'): LigneDifference[] {
  return Array.from({ length: nombre }, (_, rang) => egale(`${prefixe}${rang}`))
}

describe("affichage de la différence d'une fiche", () => {
  it('replie les lignes identiques loin de tout changement, en gardant le contexte', () => {
    const difference = [
      ...egales(10, 'a'),
      retiree('ancienne'),
      ajoutee('nouvelle'),
      ...egales(10, 'b')
    ]
    expect(regrouperDifference(difference, 2)).toEqual([
      { type: 'replie', nombre: 8 },
      { type: 'ligne', ligne: egale('a8') },
      { type: 'ligne', ligne: egale('a9') },
      { type: 'ligne', ligne: retiree('ancienne') },
      { type: 'ligne', ligne: ajoutee('nouvelle') },
      { type: 'ligne', ligne: egale('b0') },
      { type: 'ligne', ligne: egale('b1') },
      { type: 'replie', nombre: 8 }
    ])
  })

  it('garde le contexte des deux changements qui entourent une suite identique', () => {
    const difference = [ajoutee('x'), ...egales(9), ajoutee('y')]
    const morceaux = regrouperDifference(difference, 2)
    expect(morceaux).toContainEqual({ type: 'replie', nombre: 5 })
    expect(morceaux.filter((morceau) => morceau.type === 'ligne')).toHaveLength(6)
  })

  it('montre une ligne seule plutôt que de la replier', () => {
    const difference = [ajoutee('x'), ...egales(5), ajoutee('y')]
    expect(regrouperDifference(difference, 2).every((morceau) => morceau.type === 'ligne')).toBe(
      true
    )
  })

  it('replie tout si rien ne change, et ne rend rien pour une différence vide', () => {
    expect(regrouperDifference(egales(4), 2)).toEqual([{ type: 'replie', nombre: 4 }])
    expect(regrouperDifference([], 2)).toEqual([])
  })

  it('compte les lignes ajoutées et retirées', () => {
    expect(compterChangements([ajoutee('a'), retiree('b'), ajoutee('c'), egale('d')])).toEqual({
      ajoutees: 2,
      retirees: 1
    })
  })
})
