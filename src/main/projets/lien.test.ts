import { describe, expect, it } from 'vitest'
import { lireLienDeDepot } from './lien'

describe('lien d’un dépôt', () => {
  it('se lit depuis l’adresse du dépôt, d’une de ses pages ou du bouton « Cloner »', () => {
    const cas: [string, string, string][] = [
      ['https://git.exemple.fr/equipe/appli', 'https://git.exemple.fr/equipe/appli', 'appli'],
      [
        ' http://git.exemple.fr:3000/equipe/appli.git ',
        'http://git.exemple.fr:3000/equipe/appli.git',
        'appli'
      ],
      [
        'https://git.exemple.fr/equipe/Mon.Appli/src/branch/main/README.md?a=1#L3',
        'https://git.exemple.fr/equipe/Mon.Appli',
        'Mon.Appli'
      ],
      ['https://github.com/moi/appli/pull/12', 'https://github.com/moi/appli', 'appli'],
      ['https://a.fr/forge/moi/appli/issues', 'https://a.fr/forge/moi/appli', 'appli'],
      ['git@git.exemple.fr:equipe/appli.git', 'git@git.exemple.fr:equipe/appli.git', 'appli'],
      [
        'ssh://git@git.exemple.fr:2222/equipe/appli.git',
        'ssh://git@git.exemple.fr:2222/equipe/appli.git',
        'appli'
      ]
    ]
    for (const [lien, adresse, nom] of cas) {
      expect(lireLienDeDepot(lien), lien).toEqual({ adresse, nom })
    }
  })

  it('refuse ce qui n’est pas un dépôt, porte un identifiant ou ferait agir Git autrement', () => {
    const cas = [
      '',
      'appli',
      'https://git.exemple.fr/equipe',
      'https://jeton@git.exemple.fr/equipe/appli',
      'ext::sh -c calc',
      'file:///c:/depot/appli',
      '\\\\serveur\\partage\\appli',
      '--upload-pack=calc',
      '-oProxyCommand=calc@hote:a/b',
      'git@-oProxyCommand=calc:a/b',
      'ssh://-oProxyCommand=calc/a/b',
      'ssh://%2DoProxyCommand=calc@hote/a/b',
      'https://git.exemple.fr/equipe/con.git',
      'https://git.exemple.fr/equipe/...git'
    ]
    const passes = cas.filter((lien) => {
      try {
        lireLienDeDepot(lien)
        return true
      } catch {
        return false
      }
    })
    expect(passes).toEqual([])
  })
})
