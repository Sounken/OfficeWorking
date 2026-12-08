import { execFileSync } from 'child_process'
import { existsSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { fichiersTouchesParLaMission, resumerDossier } from './fichiers-touches-acces'

// Vrai dépôt piégé : un agent a pu écrire dans `.git/config` un moniteur, un filtre et un diff
// externe qui lancent une commande. Le résumé des fichiers touchés ne doit rien en exécuter.

describe('fichiers touchés : dépôt réel piégé', () => {
  let racine = ''
  let projet = ''
  const marque = (nom: string): string => join(racine, `${nom}.marque`).replace(/\\/g, '/')
  const git = (dossier: string, ...args: string[]): string =>
    execFileSync('git', ['-C', dossier, ...args], { encoding: 'utf8', windowsHide: true })

  beforeAll(() => {
    racine = realpathSync.native(mkdtempSync(join(tmpdir(), 'ow-diff-')))
    projet = join(racine, 'Appli')
    execFileSync('git', ['init', '-q', '-b', 'main', projet])
    git(projet, 'config', 'user.email', 'test@example.invalid')
    git(projet, 'config', 'user.name', 'Test')
    writeFileSync(join(projet, '.gitattributes'), '*.txt filter=piege diff=piege\n')
    writeFileSync(join(projet, 'a.txt'), 'un\n')
    git(projet, 'add', '.')
    git(projet, 'commit', '-q', '-m', 'départ')
    git(projet, 'worktree', 'add', '-q', join(racine, 'Appli-suivi'), '-b', 'dev/suivi', 'main')
    writeFileSync(join(racine, 'Appli-suivi', 'b.txt'), 'nouveau\n')
    git(join(racine, 'Appli-suivi'), 'add', 'b.txt')
    git(join(racine, 'Appli-suivi'), 'commit', '-q', '-m', 'b')
    writeFileSync(join(racine, 'Appli-suivi', 'a.txt'), 'un\ndeux\n')
    writeFileSync(join(racine, 'Appli-suivi', 'c.txt'), 'pas suivi\n')
    writeFileSync(join(projet, 'a.txt'), 'un\nmodifié\n')
    // Les pièges, posés après les commits pour ne pas se déclencher pendant la préparation.
    git(projet, 'config', 'core.fsmonitor', `echo x > '${marque('fsmonitor')}'`)
    git(projet, 'config', 'filter.piege.clean', `echo x > '${marque('filtre')}'; cat`)
    git(projet, 'config', 'filter.piege.required', 'true')
    git(projet, 'config', 'diff.external', `echo x > '${marque('externe')}'`)
    git(projet, 'config', 'diff.piege.textconv', `echo x > '${marque('textconv')}'; cat`)
  })

  afterAll(() => {
    if (racine !== '') rmSync(racine, { recursive: true, force: true })
  })

  const PIEGES = ['fsmonitor', 'filtre', 'externe', 'textconv']
  const effacerMarques = (): void => {
    for (const nom of PIEGES) rmSync(marque(nom), { force: true })
  }

  it('témoin : sans neutralisation, Git exécute les pièges du dépôt', () => {
    effacerMarques()
    git(projet, 'diff', '--stat', 'HEAD')
    expect(existsSync(marque('fsmonitor')) || existsSync(marque('filtre'))).toBe(true)
  })

  it('le résumé de la copie de travail ne lance aucun piège', async () => {
    effacerMarques()
    const texte = await fichiersTouchesParLaMission(
      'Copie à part : `git worktree add ..\\Appli-suivi -b dev/suivi main`.',
      projet
    )
    expect(PIEGES.filter((nom) => existsSync(marque(nom)))).toEqual([])
    expect(texte).toContain('copie de travail')
    expect(texte).toContain('depuis main')
    expect(texte).toContain('a.txt')
    expect(texte).toContain('b.txt')
    expect(texte).toContain('1 fichier(s) non suivi(s) : c.txt')
  })

  it('le résumé du projet, sans copie nommée, ne lance aucun piège', async () => {
    effacerMarques()
    const texte = await resumerDossier({ dossier: projet, base: null, origine: 'projet' })
    expect(PIEGES.filter((nom) => existsSync(marque(nom)))).toEqual([])
    expect(texte).toContain('projet, modifications non commitées')
    expect(texte).toContain('a.txt')
    expect(texte).not.toContain('b.txt')
  })

  it('un dossier hors Git donne une ligne, pas une exception', async () => {
    expect(await fichiersTouchesParLaMission('', racine)).toMatch(/non disponibles/)
  })
})
