import { describe, expect, it } from 'vitest'
import { jourLong, partDuTotal } from './mise-en-forme'

describe('jourLong', () => {
  it('écrit le premier du mois « 1er »', () => {
    expect(jourLong('2026-12-01')).toBe('mardi 1er décembre')
    expect(jourLong('2026-12-11')).toBe('vendredi 11 décembre')
  })
})

describe('partDuTotal', () => {
  it('rend la part en pour cent, et 0 quand le total est nul', () => {
    expect(partDuTotal(1, 4)).toBe(25)
    expect(partDuTotal(3, 0)).toBe(0)
  })
})
