import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SaisieServeur } from '@shared/contrat'

/** Le contenu du fichier, tel qu'il serait sur le disque. */
let disque: unknown
vi.mock('../noyau/stockage', () => ({
  cheminDonnees: (nom: string) => nom,
  lireJson: (_chemin: string, defaut: unknown) => disque ?? defaut,
  ecrireJson: (_chemin: string, valeur: unknown) => {
    disque = structuredClone(valeur)
  }
}))
vi.mock('electron', () => ({
  safeStorage: {
    isEncryptionAvailable: () => true,
    encryptString: (texte: string) => Buffer.from([...texte].reverse().join('')),
    decryptString: (octets: Buffer) => [...octets.toString()].reverse().join('')
  }
}))

import { dechiffrerMotDePasse, enregistrerServeur, reconnaitreEmpreinte } from './coffre'

const EMPREINTE = `SHA256:${'a'.repeat(43)}`
const saisie: SaisieServeur = {
  nom: 'Essai',
  hote: 'serveur.exemple',
  port: 22,
  comptes: [
    { utilisateur: 'agent', motDePasse: '<agent>' },
    { utilisateur: 'service', motDePasse: '<service>' }
  ]
}

beforeEach(() => {
  disque = null
})

describe('comptes d’un serveur', () => {
  it('garde un mot de passe par compte, et ne le rend jamais', () => {
    const serveur = enregistrerServeur(saisie)
    const [agent, service] = serveur.comptes
    expect(dechiffrerMotDePasse(serveur.id, agent.id)).toBe('<agent>')
    expect(dechiffrerMotDePasse(serveur.id, service.id)).toBe('<service>')
    expect(Object.keys(agent)).toEqual(['id', 'utilisateur'])
    expect(JSON.stringify(disque)).not.toContain('<agent>')
  })

  it('une modification garde les mots de passe laissés vides, change et retire les autres', () => {
    const { id, comptes } = enregistrerServeur(saisie)
    const change = enregistrerServeur({
      ...saisie,
      id,
      comptes: [
        { id: comptes[0].id, utilisateur: 'agent', motDePasse: '' },
        { utilisateur: 'nouveau', motDePasse: '<nouveau>' }
      ]
    })
    expect(change.comptes.map((c) => c.utilisateur)).toEqual(['agent', 'nouveau'])
    expect(dechiffrerMotDePasse(id, comptes[0].id)).toBe('<agent>')
    expect(() => dechiffrerMotDePasse(id, comptes[1].id)).toThrow("n'existe plus")
  })

  it('une autre adresse oublie l’empreinte et redemande les mots de passe', () => {
    const { id, comptes } = enregistrerServeur(saisie)
    reconnaitreEmpreinte(id, EMPREINTE)
    const vides = comptes.map((c) => ({ ...c, motDePasse: '' }))
    expect(enregistrerServeur({ ...saisie, id, comptes: vides }).empreinte).toBe(EMPREINTE)
    const ailleurs = { ...saisie, id, hote: 'autre.exemple' }
    expect(() => enregistrerServeur({ ...ailleurs, comptes: vides })).toThrow('mot de passe')
    expect(enregistrerServeur(ailleurs).empreinte).toBeNull()
  })

  it('refuse un compte renommé sans mot de passe, en double, ou aucun compte', () => {
    const { id, comptes } = enregistrerServeur(saisie)
    const renomme = [{ id: comptes[0].id, utilisateur: 'root', motDePasse: '' }]
    expect(() => enregistrerServeur({ ...saisie, id, comptes: renomme })).toThrow('« root »')
    const double = [saisie.comptes[0], saisie.comptes[0]]
    expect(() => enregistrerServeur({ ...saisie, nom: 'B', comptes: double })).toThrow('deux fois')
    expect(() => enregistrerServeur({ ...saisie, nom: 'B', comptes: [] })).toThrow('au moins un')
  })
})
