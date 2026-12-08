import { describe, expect, it } from 'vitest'
import { apercuTexteSimple } from './apercu-texte'

describe('apercuTexteSimple', () => {
  it('retire les dièses des titres et les met en intitulés', () => {
    expect(apercuTexteSimple('## Fait\n- un\n- deux\n\n## À décider\nrien')).toBe(
      'Fait : un ; deux ; À décider : rien'
    )
  })

  it('retire puces, numéros, citations et cases à cocher', () => {
    expect(apercuTexteSimple('* a\n+ b\n1. c\n2) d\n> e\n- [x] f')).toBe('a ; b ; c ; d ; e ; f')
  })

  it('retire gras, italique, code en ligne et liens', () => {
    expect(
      apercuTexteSimple('**Gras**, _italique_ et `code` : voir [le guide](https://exemple.fr/x)')
    ).toBe('Gras, italique et code : voir le guide')
  })

  it('garde les soulignés des noms de fichiers et les étoiles isolées', () => {
    expect(apercuTexteSimple('Fichier mon_fichier_test.ts et 3 * 4')).toBe(
      'Fichier mon_fichier_test.ts et 3 * 4'
    )
  })

  it('saute les blocs de code et les filets', () => {
    expect(apercuTexteSimple('Avant\n```\nnpm test\n```\n---\nAprès')).toBe('Avant ; Après')
  })

  it('ne double pas la ponctuation et laisse un texte simple tel quel', () => {
    expect(apercuTexteSimple('Fini.\nSuite')).toBe('Fini. Suite')
    expect(apercuTexteSimple('Une seule ligne')).toBe('Une seule ligne')
    expect(apercuTexteSimple('')).toBe('')
  })
})
