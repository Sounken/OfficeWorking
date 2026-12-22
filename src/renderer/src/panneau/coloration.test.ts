import { describe, expect, it } from 'vitest'
import { colorer, familleDe } from './coloration'

const genres = (texte: string, chemin: string): string[] =>
  colorer(texte, familleDe(chemin))
    .filter((jeton) => jeton.genre)
    .map((jeton) => `${jeton.genre}:${jeton.texte}`)

describe('colorer', () => {
  it('reconnaît mots-clés, chaînes, nombres et commentaires', () => {
    expect(genres("const a = 'b' + 12 // fin", 'x.ts')).toEqual([
      'mot_cle:const',
      "chaine:'b'",
      'nombre:12',
      'commentaire:// fin'
    ])
    expect(genres('SELECT nom FROM t -- tout', 'x.sql')).toEqual([
      'mot_cle:SELECT',
      'mot_cle:FROM',
      'commentaire:-- tout'
    ])
    expect(genres('if x: # note', 'x.py')).toEqual(['mot_cle:if', 'commentaire:# note'])
  })

  it('ne prend pas une apostrophe française ni une adresse pour du code', () => {
    expect(genres("l'équipe d'agents", 'x.tsx')).toEqual([])
    expect(genres("a('https://exemple.fr')", 'x.ts')).toEqual(["chaine:'https://exemple.fr'"])
  })

  it('redonne toujours le texte exact', () => {
    const lignes = [
      '  return `a${b}` /* c */ + 3px',
      ' * suite d’un commentaire',
      '"non fermée',
      ''
    ]
    for (const ligne of lignes) {
      const morceaux = colorer(ligne, 'c')
      expect(morceaux.map((jeton) => jeton.texte).join('')).toBe(ligne)
    }
  })

  it('laisse sans couleur un fichier inconnu ou une ligne très longue', () => {
    expect(colorer('const a', familleDe('notes.md'))).toEqual([{ texte: 'const a', genre: null }])
    expect(genres(`const ${'a'.repeat(500)}`, 'x.ts')).toEqual([])
  })
})
