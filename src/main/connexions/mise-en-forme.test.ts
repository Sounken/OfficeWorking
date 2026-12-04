import { describe, expect, it } from 'vitest'
import { mettreEnFormeResultat, valeurLisible } from './mise-en-forme'

describe('mettreEnFormeResultat', () => {
  it('rend un bilan, un en-tête et une ligne par enregistrement', () => {
    const texte = mettreEnFormeResultat({
      colonnes: ['id', 'nom', ''],
      lignes: [
        [1, 'Dupont', null],
        [2, 'Martin', 3]
      ],
      tronque: false
    })
    expect(texte).toBe('2 lignes.\nid | nom | (sans nom)\n1 | Dupont | NULL\n2 | Martin | 3')
  })

  it('dit que le résultat est tronqué et comment voir le reste', () => {
    const texte = mettreEnFormeResultat({ colonnes: ['n'], lignes: [[1], [2]], tronque: true })
    expect(texte.split('\n')[0]).toBe(
      'Résultat tronqué : seules les 2 premières lignes sont rendues (plafond de lecture). Affinez la requête (filtre, TOP, agrégat) pour voir le reste.'
    )
  })

  it('donne les colonnes même sans ligne', () => {
    expect(mettreEnFormeResultat({ colonnes: ['a', 'b'], lignes: [], tronque: false })).toBe(
      'Aucune ligne.\nColonnes : a | b'
    )
  })
})

describe('valeurLisible', () => {
  it('garde chaque valeur sur une ligne, sans séparateur ambigu', () => {
    expect(valeurLisible('a|b\r\nc\td')).toBe('a\\|b\\nc d')
  })

  it('rend les dates en ISO et les binaires en hexadécimal', () => {
    expect(valeurLisible(new Date(Date.UTC(2026, 11, 4)))).toBe('2026-12-04T00:00:00.000Z')
    expect(valeurLisible(Buffer.from([0x0a, 0xff]))).toBe('0x0AFF')
    expect(valeurLisible(Buffer.alloc(40))).toMatch(/^0x0{64}… \(40 octets\)$/)
  })

  it('coupe un texte trop long', () => {
    const texte = valeurLisible('x'.repeat(500))
    expect(texte).toHaveLength(201)
    expect(texte.endsWith('…')).toBe(true)
  })

  it('rend les autres types sans perte', () => {
    expect(valeurLisible(true)).toBe('true')
    expect(valeurLisible(12345678901234567890n)).toBe('12345678901234567890')
    expect(valeurLisible({ x: 1 })).toBe('{"x":1}')
    expect(valeurLisible(undefined)).toBe('NULL')
  })
})
