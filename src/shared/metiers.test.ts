import { describe, expect, it } from 'vitest'
import { metierCanalDe, metierDuRole, type MetierCanal } from './metiers'

describe('métier d’après le rôle', () => {
  it('lit le rôle par mots clés, sans accents ni majuscules', () => {
    expect(metierDuRole('Développeuse React')).toBe('react')
    expect(metierDuRole('SPÉCIALISTE SQL SERVER')).toBe('sql')
    expect(metierDuRole('Graphiste et designer d’interface')).toBe('design')
    expect(metierDuRole('Comptable')).toBeNull()
    expect(metierDuRole(undefined)).toBeNull()
  })

  it('range les rôles de l’équipe de départ dans les métiers du canal', () => {
    const cas: [string, MetierCanal | null][] = [
      ['Chef d’équipe', 'chef'],
      ['Développeuse React', 'dev'],
      ['Développeur React / TypeScript', 'dev'],
      ['Développeur .NET', 'dev'],
      ['Développeur TypeScript / Electron (moteur)', 'dev'],
      ['Spécialiste SQL Server', 'donnees'],
      ['Testeur', 'test'],
      ['RSSI', 'securite'],
      ['Alternant cybersécurité', 'securite'],
      ['Rédactrice', 'redaction'],
      ['Designer d’interface', 'design'],
      ['Partenaire de réflexion', 'reflexion'],
      ['Comptable', null]
    ]
    for (const [role, attendu] of cas) expect(metierCanalDe({ role }), role).toBe(attendu)
  })

  it('reconnaît le chef d’équipe à son drapeau, quel que soit son rôle', () => {
    expect(metierCanalDe({ role: 'Coordinateur', estChef: true })).toBe('chef')
  })
})
