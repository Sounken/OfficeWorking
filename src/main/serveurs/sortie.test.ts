import { describe, expect, it } from 'vitest'
import { collecterSortie } from './sortie'

describe('sortie d’une commande', () => {
  it('rend une sortie courte telle quelle, même coupée au milieu d’un caractère', () => {
    const octets = Buffer.from('déjà')
    const sortie = collecterSortie(3, 10)
    for (const octet of octets) sortie.ajouter(Buffer.from([octet]))
    expect(sortie.texte()).toBe('déjà')
  })

  it('garde le début et la fin d’une longue sortie, et dit ce qui manque', () => {
    const sortie = collecterSortie(3, 4)
    sortie.ajouter(Buffer.from('abcdef'))
    sortie.ajouter(Buffer.from('ghijkl'))
    expect(sortie.texte()).toBe('abc\n[… 5 caractères omis …]\nijkl')
  })
})
