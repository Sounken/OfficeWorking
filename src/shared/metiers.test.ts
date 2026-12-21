import { describe, expect, it } from 'vitest'
import { metierDuRole } from './metiers'

describe('métier d’après le rôle', () => {
  it('lit le rôle par mots clés, sans accents ni majuscules', () => {
    expect(metierDuRole('Développeuse React')).toBe('react')
    expect(metierDuRole('SPÉCIALISTE SQL SERVER')).toBe('sql')
    expect(metierDuRole('Graphiste et designer d’interface')).toBe('design')
    expect(metierDuRole('Comptable')).toBeNull()
    expect(metierDuRole(undefined)).toBeNull()
  })
})
