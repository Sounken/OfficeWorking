import { beforeEach, describe, expect, it } from 'vitest'
import type { PieceEnAttente } from './pieces-en-attente'
import { ecrirePiecesEnAttente, lirePiecesEnAttente, retirerPiecesEnvoyees } from './pieces-par-fil'

function piece(cle: string): PieceEnAttente {
  return { cle, fichier: new File(['contenu'], `${cle}.txt`) }
}

describe('pièces en attente par fil', () => {
  beforeEach(() => {
    for (const filId of ['f1', 'f2']) ecrirePiecesEnAttente(filId, [])
  })

  it('garde les pièces de chaque fil séparément', () => {
    ecrirePiecesEnAttente('f1', [piece('a')])
    ecrirePiecesEnAttente('f2', [piece('b'), piece('c')])
    expect(lirePiecesEnAttente('f1').map((p) => p.cle)).toEqual(['a'])
    expect(lirePiecesEnAttente('f2').map((p) => p.cle)).toEqual(['b', 'c'])
  })

  it("rend une liste vide pour un fil sans pièce, et l'oublie quand elle se vide", () => {
    expect(lirePiecesEnAttente('f1')).toEqual([])
    ecrirePiecesEnAttente('f1', [piece('a')])
    ecrirePiecesEnAttente('f1', [])
    expect(lirePiecesEnAttente('f1')).toEqual([])
  })

  it('rend une copie : modifier la liste lue ne change pas la mémoire', () => {
    ecrirePiecesEnAttente('f1', [piece('a')])
    lirePiecesEnAttente('f1').push(piece('b'))
    expect(lirePiecesEnAttente('f1')).toHaveLength(1)
  })

  it("retire les pièces envoyées sans toucher à celles ajoutées pendant l'envoi", () => {
    const envoyee = piece('a')
    ecrirePiecesEnAttente('f1', [envoyee, piece('b')])
    retirerPiecesEnvoyees('f1', [envoyee])
    expect(lirePiecesEnAttente('f1').map((p) => p.cle)).toEqual(['b'])
  })
})
