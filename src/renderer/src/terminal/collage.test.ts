import { describe, expect, it } from 'vitest'
import { preparerCollage } from './collage'

describe('preparerCollage', () => {
  it('colle une ligne seule sans rien demander', () => {
    expect(preparerCollage('ls -l\t/été')).toEqual({ texte: 'ls -l\t/été', aConfirmer: false })
  })

  it('demande confirmation dès qu’un saut de ligne ferait partir une commande', () => {
    for (const saut of ['\n', '\r', '\r\n']) {
      expect(preparerCollage(`ls${saut}`)).toEqual({ texte: 'ls\n', aConfirmer: true })
    }
  })

  it('retire ce qui refermerait le collage encadré, et ce qui ne se voit pas', () => {
    expect(preparerCollage('a\u001b[201~b\u009bc\u202ed\u200be').texte).toBe('a[201~bcde')
  })
})
