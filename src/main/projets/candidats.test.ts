import { describe, expect, it } from 'vitest'
import { raisonEcartee } from './candidats'

const TEMP = 'C:\\Users\\moi\\AppData\\Local\\Temp'

describe('raisonEcartee', () => {
  it('garde un vrai projet', () => {
    expect(raisonEcartee('C:\\Projets\\perso\\OfficeWorking', ['.git', 'src'], TEMP)).toBeNull()
  })

  it.each([
    [['package.json']],
    [['CLAUDE.md']],
    [['pyproject.toml']],
    [['App.sln']],
    [['Api.csproj']],
    [['APP.SLN']]
  ])('garde un dossier marqué par %j', (fichiers) => {
    expect(raisonEcartee('C:\\Projets\\x', fichiers, TEMP)).toBeNull()
  })

  it('écarte un dossier sans marque', () => {
    expect(raisonEcartee('C:\\Projets\\x', ['notes.txt'], TEMP)).toBe('sans-marque')
  })

  it('écarte le dossier temporaire et ce qui est dessous, même marqué', () => {
    expect(raisonEcartee(`${TEMP}\\comparatif-interface-76tm7r`, ['package.json'], TEMP)).toBe(
      'temporaire'
    )
    expect(raisonEcartee(TEMP.toLowerCase(), ['.git'], TEMP)).toBe('temporaire')
  })

  it('ne confond pas un dossier voisin du temporaire avec lui', () => {
    expect(raisonEcartee(`${TEMP}-autre\\projet`, ['.git'], TEMP)).toBeNull()
  })

  it('écarte un worktree d’agent', () => {
    expect(
      raisonEcartee('C:\\Projets\\App\\.claude\\worktrees\\lot-1', ['package.json'], TEMP)
    ).toBe('travail-agent')
  })

  it.each(['out-captures', 'out'])('écarte un chemin passant par « %s »', (dossier) => {
    expect(raisonEcartee(`C:\\Projets\\App\\${dossier}\\essai`, ['.git'], TEMP)).toBe(
      'travail-agent'
    )
  })

  it('ne prend pas « output » ni « outil » pour un dossier de sortie', () => {
    expect(raisonEcartee('C:\\Projets\\outil', ['.git'], TEMP)).toBeNull()
    expect(raisonEcartee('C:\\Projets\\output', ['.git'], TEMP)).toBeNull()
  })
})
