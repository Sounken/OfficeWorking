import { describe, expect, it } from 'vitest'
import type { CopieDuProjet, FichierModifie } from '@shared/contrat'
import { changementDuFichier, copieDuFichier } from './copie-du-fichier'

const copie = (dossier: string, principale = false): CopieDuProjet => ({
  dossier,
  branche: null,
  principale,
  comparaison: 'main',
  ajouts: 0,
  suppressions: 0,
  nombreFichiers: 0,
  liens: null,
  illisible: false
})
const COPIES = [
  copie('C:/projets/demo', true),
  copie('C:/projets/demo/.claude/worktrees/essai'),
  copie('C:/projets/demo-voisin')
]

describe('copieDuFichier', () => {
  it('trouve le projet, ou la copie rangée dedans', () => {
    expect(copieDuFichier(COPIES, 'src/a.ts')).toBe(COPIES[0])
    expect(copieDuFichier(COPIES, '.claude/worktrees/essai/src/a.ts')).toBe(COPIES[1])
  })

  it('lit un chemin complet, sans confondre deux dossiers au nom proche', () => {
    expect(copieDuFichier(COPIES, 'c:\\projets\\demo-voisin\\src\\a.ts')).toBe(COPIES[2])
    expect(copieDuFichier(COPIES, 'D:/ailleurs/a.ts')).toBeUndefined()
  })
})

describe('changementDuFichier', () => {
  const change = (chemin: string): FichierModifie => ({
    chemin,
    ancienChemin: null,
    statut: 'modifie',
    nonSuivi: false,
    binaire: false,
    ajouts: 1,
    suppressions: 0,
    morceaux: [],
    tronque: false
  })
  const fichiers = [change('README.md'), change('docs/README.md')]

  it('ne confond pas deux fichiers de même nom', () => {
    expect(changementDuFichier(COPIES, COPIES[0], fichiers, 'docs/README.md')).toBe(fichiers[1])
    expect(changementDuFichier(COPIES, COPIES[0], fichiers, 'aide/README.md')).toBeUndefined()
  })

  it('trouve un fichier de la copie rangée dans le projet', () => {
    const cite = '.claude/worktrees/essai/README.md'
    expect(changementDuFichier(COPIES, COPIES[1], fichiers, cite)).toBe(fichiers[0])
  })
})
