import { resolve } from 'path'
import { describe, expect, it } from 'vitest'
import {
  LIGNES_MAX_FICHIERS,
  choisirCible,
  indicationDeLaConsigne,
  lireCopiesDeTravail,
  mettreEnForme,
  nomsDesFiltres,
  reglagesNeutres,
  type CibleDuDiff
} from './fichiers-touches'

const PROJET = resolve('/dev/Appli')
const COPIE = resolve('/dev/Appli-suivi')

describe('copie de travail nommée par la consigne', () => {
  it('lit chemin, branche et point de départ de `git worktree add`', () => {
    expect(
      indicationDeLaConsigne(
        'Copie à part : `git worktree add ..\\Appli-suivi -b dev/suivi main`, puis `npm ci`.'
      )
    ).toEqual({ chemin: '..\\Appli-suivi', branche: 'dev/suivi', base: 'main' })
  })

  it('accepte les options avant le chemin et les guillemets', () => {
    expect(indicationDeLaConsigne('git worktree add -f -b "dev/x" "../Appli x" main')).toEqual({
      chemin: '../Appli x',
      branche: 'dev/x',
      base: 'main'
    })
    expect(indicationDeLaConsigne('git worktree add -b dev/x ../Appli-x; cd ../Appli-x')).toEqual({
      chemin: '../Appli-x',
      branche: 'dev/x',
      base: null
    })
  })

  it('se rabat sur une branche citée, et rend null si rien n’est dit', () => {
    expect(indicationDeLaConsigne('Travaille sur la branche `dev/fil-actions`.')).toEqual({
      chemin: null,
      branche: 'dev/fil-actions',
      base: null
    })
    expect(indicationDeLaConsigne('Corrige le bouton Enregistrer.')).toBeNull()
  })
})

describe('liste des copies de travail', () => {
  it('lit la sortie porcelaine, branche et copie détachée', () => {
    const sortie = [
      `worktree ${PROJET}`,
      'HEAD 1111',
      'branch refs/heads/main',
      '',
      `worktree ${COPIE}`,
      'HEAD 2222',
      'branch refs/heads/dev/suivi',
      '',
      'worktree /ailleurs',
      'HEAD 3333',
      'detached',
      ''
    ].join('\n')
    expect(lireCopiesDeTravail(sortie)).toEqual([
      { chemin: PROJET, branche: 'main' },
      { chemin: COPIE, branche: 'dev/suivi' },
      { chemin: '/ailleurs', branche: null }
    ])
  })
})

describe('choix de la cible du diff', () => {
  const copies = [
    { chemin: PROJET, branche: 'main' },
    { chemin: COPIE, branche: 'dev/suivi' }
  ]

  it('prend la copie connue de Git, par chemin relatif au projet', () => {
    const indication = { chemin: '../Appli-suivi', branche: null, base: 'main' }
    expect(choisirCible(indication, copies, PROJET, 'abc')).toEqual({
      dossier: COPIE,
      base: 'main',
      origine: 'copie'
    })
  })

  it('prend la copie par sa branche, avec le HEAD du projet pour départ', () => {
    const indication = { chemin: null, branche: 'dev/suivi', base: null }
    expect(choisirCible(indication, copies, PROJET, 'abc')).toEqual({
      dossier: COPIE,
      base: 'abc',
      origine: 'copie'
    })
  })

  it('ne lance pas Git dans un dossier que Git ne connaît pas comme copie du dépôt', () => {
    const indication = { chemin: 'C:\\Windows', branche: 'inconnue', base: 'main' }
    expect(choisirCible(indication, copies, PROJET, 'abc')).toEqual({
      dossier: PROJET,
      base: null,
      origine: 'projet'
    })
  })

  it('se rabat sur le projet sans indication, ou quand la copie est le projet lui-même', () => {
    expect(choisirCible(null, copies, PROJET, 'abc').origine).toBe('projet')
    const surLeProjet = { chemin: '.', branche: null, base: 'main' }
    expect(choisirCible(surLeProjet, copies, PROJET, 'abc')).toEqual({
      dossier: PROJET,
      base: null,
      origine: 'projet'
    })
  })
})

describe('réglages neutres', () => {
  it('vide le moniteur, le diff externe et chaque filtre nommé', () => {
    const args = reglagesNeutres(
      nomsDesFiltres('filter.lfs.clean\nfilter.lfs.smudge\nfilter.a.b.process\n')
    )
    const reglages = args.filter((_, i) => i % 2 === 1)
    expect(args.filter((_, i) => i % 2 === 0).every((a) => a === '-c')).toBe(true)
    expect(reglages).toEqual(
      expect.arrayContaining([
        'core.fsmonitor=',
        'diff.external=',
        'filter.lfs.clean=',
        'filter.lfs.smudge=',
        'filter.lfs.process=',
        'filter.lfs.required=false',
        'filter.a.b.clean=',
        'filter.a.b.process='
      ])
    )
  })

  it('refuse un nom de filtre que `-c` couperait', () => {
    expect(() => reglagesNeutres(['a=b'])).toThrow()
  })
})

describe('mise en forme', () => {
  const copie: CibleDuDiff = { dossier: COPIE, base: 'main', origine: 'copie' }
  const total = ' 2 files changed, 10 insertions(+), 3 deletions(-)'

  it('garde la liste, la ligne de total et les non suivis', () => {
    const texte = mettreEnForme(copie, ` a.ts | 5 +++--\n b.ts | 8 ++++++++\n${total}\n`, ['c.ts'])
    expect(texte).toBe(
      [
        `Fichiers touchés (copie de travail ${COPIE}, depuis main) :`,
        ' a.ts | 5 +++--',
        ' b.ts | 8 ++++++++',
        total,
        ' 1 fichier(s) non suivi(s) : c.ts'
      ].join('\n')
    )
  })

  it('borne le nombre de lignes', () => {
    const lignes = Array.from({ length: 40 }, (_, i) => ` f${i}.ts | 1 +`).join('\n')
    const texte = mettreEnForme(copie, `${lignes}\n 40 files changed, 40 insertions(+)`, [])
    const sortie = texte?.split('\n') ?? []
    expect(sortie).toHaveLength(1 + LIGNES_MAX_FICHIERS + 2)
    expect(sortie).toContain(' … et 15 autres fichiers')
    expect(sortie.at(-1)).toBe(' 40 files changed, 40 insertions(+)')
  })

  it('rend null quand rien n’a changé', () => {
    expect(mettreEnForme(copie, '', [])).toBeNull()
  })
})
