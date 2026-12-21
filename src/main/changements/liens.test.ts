import { describe, expect, it } from 'vitest'
import { adresseWebDuDepot, liensDeBranche } from './liens'

describe('adresseWebDuDepot', () => {
  it('lit les adresses HTTPS et SSH, sans .git', () => {
    expect(adresseWebDuDepot('https://github.com/proprio/depot.git')).toBe(
      'https://github.com/proprio/depot'
    )
    expect(adresseWebDuDepot('git@github.com:proprio/depot.git\n')).toBe(
      'https://github.com/proprio/depot'
    )
    expect(adresseWebDuDepot('ssh://git@forge.exemple:2222/proprio/depot.git')).toBe(
      'https://forge.exemple/proprio/depot'
    )
  })

  it('retire tout identifiant porté par l’adresse', () => {
    const adresse = adresseWebDuDepot('https://jeton-secret@forge.exemple/proprio/depot.git')
    expect(adresse).toBe('https://forge.exemple/proprio/depot')
    expect(adresseWebDuDepot('https://nom:motdepasse@forge.exemple:3000/proprio/depot')).toBe(
      'https://forge.exemple:3000/proprio/depot'
    )
  })

  it('refuse un chemin local ou une adresse illisible', () => {
    expect(adresseWebDuDepot('C:\\depots\\projet')).toBeNull()
    expect(adresseWebDuDepot('file:///c/depots/projet')).toBeNull()
    expect(adresseWebDuDepot('https://forge.exemple/')).toBeNull()
  })
})

describe('liensDeBranche', () => {
  it('construit les liens GitHub', () => {
    expect(
      liensDeBranche('https://github.com/p/d', 'dev/menu', 'main', {
        poussee: true,
        commitsAPousser: 2
      })
    ).toEqual({
      hebergeur: 'github',
      branche: 'https://github.com/p/d/tree/dev/menu',
      comparaison: 'https://github.com/p/d/compare/main...dev/menu?expand=1',
      poussee: true,
      commitsAPousser: 2
    })
  })

  it('construit les liens Gitea pour tout autre hôte, branche encodée', () => {
    expect(
      liensDeBranche('https://forge.exemple/p/d', 'dev/é#1', 'main', {
        poussee: false,
        commitsAPousser: 0
      })
    ).toEqual({
      hebergeur: 'gitea',
      branche: 'https://forge.exemple/p/d/src/branch/dev/%C3%A9%231',
      comparaison: 'https://forge.exemple/p/d/compare/main...dev/%C3%A9%231',
      poussee: false,
      commitsAPousser: 0
    })
  })
})
