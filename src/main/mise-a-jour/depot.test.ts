import { describe, expect, it } from 'vitest'
import { adresseDerniereVersion, adresseTelechargement, etiquetteDeLaReponse } from './depot'

const DEPOT = 'http://depot.exemple:3000/equipe/projet'

describe('adresseDerniereVersion', () => {
  it('passe par api.github.com pour un dépôt de github.com', () => {
    const attendue = 'https://api.github.com/repos/equipe/projet/releases/latest'
    expect(adresseDerniereVersion('https://github.com/equipe/projet')).toBe(attendue)
    expect(adresseDerniereVersion('https://github.com/equipe/projet/')).toBe(attendue)
  })

  it('passe par /api/v3 pour un autre serveur, avec ou sans barre finale', () => {
    const attendue = 'http://depot.exemple:3000/api/v3/repos/equipe/projet/releases/latest'
    expect(adresseDerniereVersion(DEPOT)).toBe(attendue)
    expect(adresseDerniereVersion(`${DEPOT}/`)).toBe(attendue)
  })

  it("refuse une adresse vide, d'un autre protocole ou qui n'est pas « /proprietaire/depot »", () => {
    const adresses = [
      '',
      'pas une adresse',
      'ftp://depot.exemple/equipe/projet',
      'http://depot.exemple/',
      'http://depot.exemple/equipe',
      'http://depot.exemple/equipe/projet/releases'
    ]
    expect(adresses.filter((adresse) => adresseDerniereVersion(adresse) !== null)).toEqual([])
  })
})

describe('etiquetteDeLaReponse', () => {
  it("lit l'étiquette d'une version", () => {
    expect(etiquetteDeLaReponse({ tag_name: 'v0.2.0', draft: false })).toBe('v0.2.0')
    expect(etiquetteDeLaReponse({ tag_name: 'v1.0.0-beta.1' })).toBe('v1.0.0-beta.1')
  })

  it('refuse une réponse mal formée, une étiquette hors « vX.Y.Z »', () => {
    const reponses = [
      null,
      'v0.2.0',
      {},
      { tag_name: 3 },
      { tag_name: 'latest' },
      { tag_name: '0.2.0' }
    ]
    expect(reponses.filter((reponse) => etiquetteDeLaReponse(reponse) !== null)).toEqual([])
  })

  it('refuse une étiquette qui sortirait du dossier de la version', () => {
    expect(etiquetteDeLaReponse({ tag_name: 'v1.0.0/../../x' })).toBeNull()
    expect(etiquetteDeLaReponse({ tag_name: 'v1.0.0?a=b' })).toBeNull()
  })
})

describe('adresseTelechargement', () => {
  it('rend le dossier des pièces jointes de la version', () => {
    expect(adresseTelechargement(DEPOT, 'v0.2.0')).toBe(
      'http://depot.exemple:3000/equipe/projet/releases/download/v0.2.0'
    )
    expect(adresseTelechargement('https://github.com/equipe/projet', 'v0.2.0')).toBe(
      'https://github.com/equipe/projet/releases/download/v0.2.0'
    )
  })

  it('refuse une étiquette douteuse ou un dépôt invalide', () => {
    expect(adresseTelechargement(DEPOT, 'v0.2.0/../x')).toBeNull()
    expect(adresseTelechargement('rien', 'v0.2.0')).toBeNull()
  })
})
