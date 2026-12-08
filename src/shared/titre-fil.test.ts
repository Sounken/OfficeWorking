import { describe, expect, it } from 'vitest'
import { TITRE_FIL_MAX } from './contrat'
import { validerTitreFil } from './titre-fil'

describe('validerTitreFil', () => {
  it('garde un titre ordinaire, sans les espaces autour', () => {
    expect(validerTitreFil('  Refonte du fil  ')).toEqual({ valide: true, titre: 'Refonte du fil' })
  })

  it('ramène le titre sur une ligne', () => {
    expect(validerTitreFil('Deux\nlignes\t et   espaces')).toEqual({
      valide: true,
      titre: 'Deux lignes et espaces'
    })
  })

  it('refuse un titre vide ou fait d’espaces', () => {
    expect(validerTitreFil('').valide).toBe(false)
    expect(validerTitreFil('   \n ').valide).toBe(false)
  })

  it('accepte un caractère et la longueur maximale', () => {
    expect(validerTitreFil('A')).toEqual({ valide: true, titre: 'A' })
    const long = 'x'.repeat(TITRE_FIL_MAX)
    expect(validerTitreFil(long)).toEqual({ valide: true, titre: long })
  })

  it('refuse un titre trop long, en le disant', () => {
    const resultat = validerTitreFil('x'.repeat(TITRE_FIL_MAX + 1))
    expect(resultat).toEqual({
      valide: false,
      erreur: `Le titre fait ${TITRE_FIL_MAX + 1} caractères : ${TITRE_FIL_MAX} au plus.`
    })
  })

  it('compte un emoji pour un caractère', () => {
    expect(validerTitreFil('🚀'.repeat(TITRE_FIL_MAX)).valide).toBe(true)
  })

  it('refuse ce qui n’est pas un texte', () => {
    expect(validerTitreFil(42).valide).toBe(false)
    expect(validerTitreFil(undefined).valide).toBe(false)
  })
})
