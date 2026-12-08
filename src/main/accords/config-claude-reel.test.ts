import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { refusConfigClaude, REFUS_CONFIG_CLAUDE, type ConfigClaude } from './config-claude'

// Vrais dossiers et jonctions dans un dossier temporaire : la configuration de Claude Code est
// aussi refusée quand le chemin passe par un lien.
const decrit = process.platform === 'win32' ? describe : describe.skip

decrit('configuration de Claude Code : chemins réels', () => {
  let racine = ''
  let config: ConfigClaude
  let projet = ''
  let jonctionVersConfig = ''
  let jonctionVersReglagesDuProjet = ''

  beforeAll(() => {
    racine = realpathSync.native(mkdtempSync(join(tmpdir(), 'ow-config-')))
    projet = join(racine, 'projets', 'Appli')
    mkdirSync(join(racine, '.claude', 'hooks'), { recursive: true })
    mkdirSync(join(projet, '.claude'), { recursive: true })
    writeFileSync(join(racine, '.claude', 'settings.json'), '{}')
    writeFileSync(join(projet, '.claude', 'settings.json'), '{}')
    config = { home: racine, dossierConfig: null }
    jonctionVersConfig = join(racine, 'raccourci-config')
    jonctionVersReglagesDuProjet = join(racine, 'raccourci-projet-claude')
    symlinkSync(join(racine, '.claude'), jonctionVersConfig, 'junction')
    symlinkSync(join(projet, '.claude'), jonctionVersReglagesDuProjet, 'junction')
  })

  afterAll(() => {
    if (racine !== '') rmSync(racine, { recursive: true, force: true })
  })

  const juger = (outil: string, entree: Record<string, unknown>): string | null =>
    refusConfigClaude({ outil, entree }, config, projet)

  it('refuse l’écriture par une jonction vers ~/.claude', () => {
    expect(juger('Write', { file_path: join(jonctionVersConfig, 'CLAUDE.md'), content: '' })).toBe(
      REFUS_CONFIG_CLAUDE
    )
    expect(
      juger('Write', { file_path: join(jonctionVersConfig, 'hooks', 'nouveau.js'), content: '' })
    ).toBe(REFUS_CONFIG_CLAUDE)
  })

  it('refuse l’écriture de settings.json d’un projet par une jonction', () => {
    expect(
      juger('Write', {
        file_path: join(jonctionVersReglagesDuProjet, 'settings.json'),
        content: ''
      })
    ).toBe(REFUS_CONFIG_CLAUDE)
  })

  it('refuse les chemins réels existants et laisse la lecture et le CLAUDE.md du projet', () => {
    expect(juger('Edit', { file_path: join(racine, '.claude', 'settings.json') })).toBe(
      REFUS_CONFIG_CLAUDE
    )
    expect(juger('Write', { file_path: join(projet, '.claude', 'settings.json') })).toBe(
      REFUS_CONFIG_CLAUDE
    )
    expect(juger('Read', { file_path: join(racine, '.claude', 'settings.json') })).toBeNull()
    expect(juger('Write', { file_path: join(projet, 'CLAUDE.md'), content: '#' })).toBeNull()
  })
})
