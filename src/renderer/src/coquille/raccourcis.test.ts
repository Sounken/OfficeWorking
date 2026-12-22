import { describe, expect, it } from 'vitest'
import { raccourciDe } from './raccourcis'

const frappe = (key: string, autres = {}): Parameters<typeof raccourciDe>[0] => ({
  key,
  ctrlKey: true,
  metaKey: false,
  altKey: false,
  shiftKey: false,
  ...autres
})

describe('raccourciDe', () => {
  it('reconnaît les raccourcis, majuscule verrouillée comprise', () => {
    expect(raccourciDe(frappe('k'))).toBe('palette')
    expect(raccourciDe(frappe('B'))).toBe('colonne')
  })

  it('laisse passer AltGr, Maj et une touche seule', () => {
    expect(raccourciDe(frappe('n', { altKey: true }))).toBeNull()
    expect(raccourciDe(frappe('k', { shiftKey: true }))).toBeNull()
    expect(raccourciDe(frappe('k', { ctrlKey: false }))).toBeNull()
    expect(raccourciDe(frappe('z'))).toBeNull()
  })
})
