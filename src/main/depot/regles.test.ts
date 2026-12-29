import { describe, expect, it } from 'vitest'
import { BRANCHE_MAX } from '@shared/contrat'
import {
  choisirFichiers,
  enPathspecs,
  estBranchePrincipale,
  lireFichiers,
  nettoyerSortie,
  refusNomDeBranche
} from './regles'

describe('nom de branche', () => {
  it.each(['dev/écran', 'correctif-12', 'a', 'v1.2_essai'])('accepte « %s »', (nom) => {
    expect(refusNomDeBranche(nom, 'main')).toBeNull()
  })

  it.each([
    '',
    '-f',
    '--force',
    'a b',
    'a:b',
    '+a',
    'a~1',
    'a..b',
    'a//b',
    '/a',
    'a/',
    'a/.b',
    'a.lock/b',
    'a.',
    'a\nb',
    'HEAD',
    '@{-1}',
    'x'.repeat(BRANCHE_MAX + 1)
  ])('refuse « %s »', (nom) => {
    expect(refusNomDeBranche(nom, 'main')).not.toBeNull()
  })

  it('refuse le nom d’une branche principale, sans regarder la casse', () => {
    for (const nom of ['main', 'Master', 'Tronc']) {
      expect(refusNomDeBranche(nom, 'tronc')).toContain('branche principale')
    }
    expect(estBranchePrincipale('main', 'develop')).toBe(true)
    expect(estBranchePrincipale('dev/main', 'main')).toBe(false)
  })
})

describe('fichiers non commités', () => {
  const sortie = ['M', 'a.ts', 'R100', 'vieux.ts', 'neuf.ts', 'D', 'parti é.ts', ''].join('\0')
  const fichiers = lireFichiers(sortie, ['ajout[1].ts', 'a.ts'])

  it('lit les statuts, les renommages et les nouveaux fichiers, sans doublon', () => {
    expect(fichiers).toEqual([
      { chemin: 'a.ts', ancienChemin: null, statut: 'modifie', nonSuivi: false },
      { chemin: 'neuf.ts', ancienChemin: 'vieux.ts', statut: 'renomme', nonSuivi: false },
      { chemin: 'parti é.ts', ancienChemin: null, statut: 'supprime', nonSuivi: false },
      { chemin: 'ajout[1].ts', ancienChemin: null, statut: 'ajoute', nonSuivi: true }
    ])
    expect(lireFichiers('', [])).toEqual([])
  })

  it('un renommage emporte son ancien chemin ; un nouveau fichier est à annoncer', () => {
    expect(choisirFichiers(['neuf.ts', 'ajout[1].ts'], fichiers)).toEqual({
      accepte: true,
      chemins: ['vieux.ts', 'neuf.ts', 'ajout[1].ts'],
      nonSuivis: ['ajout[1].ts']
    })
  })

  it('refuse un chemin hors de la liste, même proche', () => {
    for (const chemin of ['../a.ts', './a.ts', 'A.ts', '*', '--all', 'vieux.ts', 'C:/a.ts']) {
      expect(choisirFichiers(['a.ts', chemin], fichiers).accepte).toBe(false)
    }
    expect(choisirFichiers([], fichiers).accepte).toBe(false)
  })

  it('refuse ce qui ne tiendrait pas dans une ligne de commande de Windows', () => {
    const noms = Array.from({ length: 400 }, (_, i) => `${'dossier/'.repeat(6)}${i}.ts`)
    expect(choisirFichiers(noms, lireFichiers('', noms)).accepte).toBe(false)
  })

  it('passe les chemins après « -- », pris à la lettre', () => {
    expect(enPathspecs(['-a.ts', '*.ts'])).toEqual([
      '--',
      ':(top,literal)-a.ts',
      ':(top,literal)*.ts'
    ])
  })
})

describe('réponse de Git', () => {
  it('retire les couleurs, la progression et l’identifiant d’une adresse', () => {
    const brute =
      "\u001b[31mrefus\u001b[0m\r\nEnvoi : 10%\rEnvoi : 100%\nfatal: 'https://jeton-secret@hote.exemple/a/b.git/'"
    expect(nettoyerSortie(brute)).toBe(
      "refus\nEnvoi : 100%\nfatal: 'https://hote.exemple/a/b.git/'"
    )
    expect(nettoyerSortie(' \n ')).toBeNull()
  })

  it('garde la fin d’une longue réponse', () => {
    const nette = nettoyerSortie(`${'x'.repeat(9_000)}\nla raison`)
    expect(nette?.length).toBeLessThan(5_000)
    expect(nette?.endsWith('la raison')).toBe(true)
  })
})
