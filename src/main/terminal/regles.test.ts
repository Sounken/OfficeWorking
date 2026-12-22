import { describe, expect, it } from 'vitest'
import { TERMINAL_COLONNES_MAX, TERMINAL_ECRITURE_MAX, TERMINAL_LIGNES_MIN } from '@shared/contrat'
import {
  dossierDeDepart,
  environnementDuTerminal,
  executablePowerShell,
  tailleDuTerminal,
  verifierEcriture
} from './regles'

const PROJET = 'C:\\projets\\demo'
const COPIES = [
  { chemin: 'C:/projets/demo', branche: 'main' },
  { chemin: 'C:/projets/demo/.claude/worktrees/essai', branche: 'dev/essai' }
]

describe('dossier de départ du terminal', () => {
  it('prend le projet quand aucune copie de travail n’est demandée', () => {
    expect(dossierDeDepart(PROJET, COPIES, undefined)).toBe(PROJET)
    expect(dossierDeDepart(PROJET, [], '')).toBe(PROJET)
  })

  it('accepte une copie de travail connue de Git, et rend le chemin de Git', () => {
    expect(dossierDeDepart(PROJET, COPIES, 'c:\\PROJETS\\demo\\.claude\\worktrees\\essai\\')).toBe(
      'C:\\projets\\demo\\.claude\\worktrees\\essai'
    )
  })

  it('refuse un dossier que Git ne connaît pas comme copie du projet', () => {
    expect(() => dossierDeDepart(PROJET, COPIES, 'C:\\Windows')).toThrow(/copie de travail/)
    expect(() => dossierDeDepart(PROJET, COPIES, 'C:\\projets\\demo\\src')).toThrow()
    // Projet hors Git : aucune copie connue, seul le projet passe.
    expect(() => dossierDeDepart(PROJET, [], 'C:\\projets\\demo')).toThrow()
  })

  it('refuse un chemin relatif ou qui n’est pas du texte', () => {
    expect(() => dossierDeDepart(PROJET, COPIES, '.claude/worktrees/essai')).toThrow(
      /chemin complet/
    )
    expect(() => dossierDeDepart(PROJET, COPIES, '..\\..\\Windows')).toThrow()
    expect(() => dossierDeDepart(PROJET, COPIES, 42)).toThrow()
    expect(() => dossierDeDepart(PROJET, COPIES, { chemin: PROJET })).toThrow()
  })
})

describe('taille du terminal', () => {
  it('prend 80 × 24 par défaut', () => {
    expect(tailleDuTerminal(undefined, undefined)).toEqual({ colonnes: 80, lignes: 24 })
  })

  it('ramène une taille hors bornes dans ses bornes, en entiers', () => {
    expect(tailleDuTerminal(100_000, 0)).toEqual({
      colonnes: TERMINAL_COLONNES_MAX,
      lignes: TERMINAL_LIGNES_MIN
    })
    expect(tailleDuTerminal(120.7, 30.2)).toEqual({ colonnes: 120, lignes: 30 })
  })

  it('refuse ce qui n’est pas un nombre fini', () => {
    expect(() => tailleDuTerminal('80', 24)).toThrow()
    expect(() => tailleDuTerminal(80, Number.NaN)).toThrow()
    expect(() => tailleDuTerminal(Number.POSITIVE_INFINITY, 24)).toThrow()
  })
})

describe('écriture dans le terminal', () => {
  it('laisse passer du texte borné, et refuse le reste', () => {
    expect(verifierEcriture('echo bonjour\r')).toBe('echo bonjour\r')
    expect(() => verifierEcriture('x'.repeat(TERMINAL_ECRITURE_MAX + 1))).toThrow(/trop long/)
    expect(() => verifierEcriture(['dir'])).toThrow()
  })
})

describe('lancement de PowerShell', () => {
  it('lance l’exécutable du système par son chemin complet', () => {
    expect(executablePowerShell({ SystemRoot: 'D:\\Win' })).toMatch(
      /^D:[\\/]Win[\\/]System32[\\/]WindowsPowerShell[\\/]v1\.0[\\/]powershell\.exe$/
    )
  })

  it('retire les variables d’Electron de l’environnement', () => {
    expect(
      environnementDuTerminal({
        PATH: 'C:\\Windows',
        ELECTRON_RUN_AS_NODE: '1',
        electron_renderer_url: 'http://localhost',
        VIDE: undefined
      })
    ).toEqual({ PATH: 'C:\\Windows' })
  })
})
