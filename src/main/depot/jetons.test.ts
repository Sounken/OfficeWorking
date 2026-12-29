import { beforeEach, describe, expect, it, vi } from 'vitest'

/** Le contenu du fichier, tel qu'il serait sur le disque. */
let disque: unknown
let chiffrement = true
vi.mock('../noyau/stockage', () => ({
  cheminDonnees: (nom: string) => nom,
  lireJson: (_chemin: string, defaut: unknown) => disque ?? defaut,
  ecrireJson: (_chemin: string, valeur: unknown) => {
    disque = structuredClone(valeur)
  }
}))
vi.mock('electron', () => ({
  safeStorage: {
    isEncryptionAvailable: () => chiffrement,
    encryptString: (texte: string) => Buffer.from([...texte].reverse().join('')),
    decryptString: (octets: Buffer) => [...octets.toString()].reverse().join('')
  }
}))

import { enregistrerJeton, jetonPour, listerJetons, siteDeLAdresse, supprimerJeton } from './jetons'

beforeEach(() => {
  disque = null
  chiffrement = true
})

describe('jeton lié à son site', () => {
  it('ne sort que pour le protocole, l’hôte et le port saisis', () => {
    enregistrerJeton({ adresse: 'http://git.exemple:3000/equipe/projet', jeton: 'essai-a' })
    expect(jetonPour('http://git.exemple:3000')).toBe('essai-a')
    for (const site of [
      'https://git.exemple:3000',
      'http://git.exemple',
      'http://git.exemple:3001',
      'http://autre.git.exemple:3000',
      'http://git.exemple:3000.ailleurs.exemple',
      'https://github.com'
    ]) {
      expect(jetonPour(site)).toBeNull()
    }
  })

  it('n’est ni rendu à l’interface, ni écrit en clair', () => {
    const jetons = enregistrerJeton({ adresse: 'https://github.com', jeton: 'essai-b' })
    expect(jetons).toEqual([{ site: 'https://github.com', hebergeur: 'github' }])
    expect(JSON.stringify(disque)).not.toContain('essai-b')
  })

  it('un nouveau jeton remplace celui du même site ; un autre site garde le sien', () => {
    enregistrerJeton({ adresse: 'http://git.exemple:3000', jeton: 'ancien' })
    enregistrerJeton({ adresse: 'http://git.exemple:3001', jeton: 'voisin' })
    enregistrerJeton({ adresse: 'http://git.exemple:3000/', jeton: 'nouveau' })
    expect(jetonPour('http://git.exemple:3000')).toBe('nouveau')
    supprimerJeton('http://git.exemple:3000')
    expect(listerJetons().map(({ site }) => site)).toEqual(['http://git.exemple:3001'])
  })

  it('n’est pas enregistré sans chiffrement', () => {
    chiffrement = false
    expect(() => enregistrerJeton({ adresse: 'https://github.com', jeton: 'x' })).toThrow(
      "n'est pas enregistré"
    )
    expect(disque).toBeNull()
  })
})

describe('saisie', () => {
  it('ramène GitHub à une seule adresse, toujours chiffrée', () => {
    for (const adresse of [
      'http://github.com/a/b',
      'https://www.github.com',
      'https://api.github.com'
    ]) {
      expect(siteDeLAdresse(adresse)).toBe('https://github.com')
    }
  })

  it('refuse une adresse ou un jeton mal formé, sans répéter le jeton', () => {
    for (const adresse of ['', 'git.exemple', 'ssh://git.exemple/a', 'https://moi:x@git.exemple']) {
      expect(() => siteDeLAdresse(adresse)).toThrow("L'adresse du site")
    }
    expect(() => enregistrerJeton({ adresse: 'https://github.com', jeton: ' ' })).toThrow(
      'obligatoire'
    )
    expect(() => enregistrerJeton({ adresse: 'https://github.com', jeton: 'ab\r\ncd' })).toThrow(
      /^(?!.*cd).*caractère inattendu/
    )
  })
})
