import { describe, expect, it } from 'vitest'
import type { PointPoste } from '@shared/contrat'
import {
  diagnostiquerPoste,
  extensionsAControles,
  lireVersion,
  reglagesOntDesControles,
  type ConstatsPoste
} from './diagnostic'

const posteComplet: ConstatsPoste = {
  versionClaudeCode: '2.1.3',
  versionMoteur: '2.1.336',
  connexion: 'compte',
  consignesPersonnelles: true,
  extensionsAControles: ['custom-agent'],
  controlesDansReglages: false,
  reglagesIllisibles: false
}

function point(constats: ConstatsPoste, sujet: PointPoste['sujet']): PointPoste {
  const trouve = diagnostiquerPoste(constats).points.find((p) => p.sujet === sujet)
  if (!trouve) throw new Error(`Point ${sujet} absent`)
  return trouve
}

describe('vérification du poste', () => {
  it('poste complet : tout est vert et prêt', () => {
    const verification = diagnostiquerPoste(posteComplet)
    expect(verification.pret).toBe(true)
    expect(verification.points.map((p) => p.niveau)).toEqual(['ok', 'ok', 'ok', 'ok'])
    expect(verification.versionClaudeCode).toBe('2.1.3')
    expect(point(posteComplet, 'installation').message).toBe('Version 2.1.3.')
    expect(point(posteComplet, 'hooks').message).toContain('custom-agent')
  })

  it("sans connexion, le poste n'est pas prêt et le message dit quoi taper", () => {
    const constats = { ...posteComplet, connexion: 'aucune' as const }
    expect(diagnostiquerPoste(constats).pret).toBe(false)
    const connexion = point(constats, 'connexion')
    expect(connexion.niveau).toBe('bloquant')
    expect(connexion.message).toContain('« claude »')
    expect(connexion.message).not.toContain("Installez d'abord")
  })

  it("sans Claude Code ni connexion, le message commence par l'installation", () => {
    const constats = { ...posteComplet, versionClaudeCode: null, connexion: 'aucune' as const }
    expect(point(constats, 'installation').niveau).toBe('attention')
    expect(point(constats, 'connexion').message).toContain("Installez d'abord Claude Code")
  })

  it("Claude Code absent mais connexion présente : attention, pas bloquant", () => {
    const constats = { ...posteComplet, versionClaudeCode: null }
    const verification = diagnostiquerPoste(constats)
    expect(verification.pret).toBe(true)
    expect(point(constats, 'installation').titre).toBe("Claude Code n'est pas installé")
  })

  it("une clé d'API prévient d'une facturation hors abonnement", () => {
    const constats = { ...posteComplet, connexion: 'cle_api' as const }
    expect(point(constats, 'connexion').niveau).toBe('attention')
    expect(point(constats, 'connexion').message).toContain('ANTHROPIC_API_KEY')
    expect(diagnostiquerPoste(constats).pret).toBe(true)
  })

  it('un jeton fourni par variable vaut connexion', () => {
    expect(point({ ...posteComplet, connexion: 'jeton' }, 'connexion').niveau).toBe('ok')
  })

  it('sans règles personnelles ni contrôles : deux points d’attention', () => {
    const constats = {
      ...posteComplet,
      consignesPersonnelles: false,
      extensionsAControles: []
    }
    expect(point(constats, 'consignes').niveau).toBe('attention')
    expect(point(constats, 'consignes').message).toContain('CLAUDE.md')
    expect(point(constats, 'hooks').titre).toBe('Aucun contrôle automatique du poste')
    expect(diagnostiquerPoste(constats).pret).toBe(true)
  })

  it('des contrôles écrits dans les réglages comptent', () => {
    const constats = { ...posteComplet, extensionsAControles: [], controlesDansReglages: true }
    expect(point(constats, 'hooks').niveau).toBe('ok')
    expect(point(constats, 'hooks').message).toContain('vos réglages de Claude Code')
  })

  it('des réglages illisibles sont signalés plutôt que réputés contrôlés', () => {
    const constats = { ...posteComplet, reglagesIllisibles: true }
    expect(point(constats, 'hooks').niveau).toBe('attention')
    expect(point(constats, 'hooks').titre).toBe('Réglages de Claude Code illisibles')
  })
})

describe('lecture des constats', () => {
  it('lit la version de la sortie de claude --version', () => {
    expect(lireVersion('2.1.3 (Claude Code)\n')).toBe('2.1.3')
    expect(lireVersion('commande introuvable')).toBeNull()
  })

  it('reconnaît des contrôles dans les réglages', () => {
    expect(reglagesOntDesControles({ hooks: { PreToolUse: [{ matcher: 'Bash' }] } })).toBe(true)
    expect(reglagesOntDesControles({ hooks: { PreToolUse: [] } })).toBe(false)
    expect(reglagesOntDesControles({})).toBe(false)
    expect(reglagesOntDesControles(null)).toBe(false)
  })

  it('ne compte que les extensions activées qui déclarent des contrôles', () => {
    const installees = {
      version: 2,
      plugins: {
        'custom-agent@interne': [{ installPath: 'C:/ext/custom-agent' }],
        'sans-hooks@interne': [{ installPath: 'C:/ext/sans-hooks' }],
        'desactivee@interne': [{ installPath: 'C:/ext/desactivee' }],
        'ancien-format@interne': { installPath: 'C:/ext/ancien' }
      }
    }
    const reglages = {
      enabledPlugins: {
        'custom-agent@interne': true,
        'sans-hooks@interne': true,
        'desactivee@interne': false,
        'ancien-format@interne': true
      }
    }
    const avecControles = new Set(['C:/ext/custom-agent', 'C:/ext/desactivee', 'C:/ext/ancien'])
    expect(extensionsAControles(installees, reglages, (d) => avecControles.has(d))).toEqual([
      'ancien-format',
      'custom-agent'
    ])
    expect(extensionsAControles(undefined, reglages, () => true)).toEqual([])
    expect(extensionsAControles(installees, undefined, () => true)).toEqual([])
  })
})
