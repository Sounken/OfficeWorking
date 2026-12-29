import { describe, expect, it } from 'vitest'
import type { Agent } from '@shared/contrat'
import {
  proposerAutomatisation,
  proposerConnexion,
  proposerLancement,
  proposerProjet,
  proposerServeur
} from './propositions'

const PROFIL = 'C:\\Users\\camille'

describe('projet proposé', () => {
  it('refuse un dossier qui contient le profil Windows, et un chemin relatif', () => {
    for (const large of [PROFIL, 'C:\\Users', 'c:\\', 'C:\\USERS\\Camille\\']) {
      expect(() => proposerProjet(large, PROFIL)).toThrow('trop large')
    }
    expect(() => proposerProjet('projets\\appli', PROFIL)).toThrow('chemin complet')
  })

  it('accepte un dossier rangé sous le profil', () => {
    expect(proposerProjet(`${PROFIL}\\appli\\`, PROFIL)).toEqual({
      type: 'projet',
      chemin: `${PROFIL}\\appli`
    })
  })
})

describe('commandes de Run proposées', () => {
  const commande = { nom: 'API', dossier: 'src/Api', commande: 'dotnet run' }

  it('refuse ce que l’utilisateur ne lirait pas', () => {
    expect(() =>
      proposerLancement('p1', [{ ...commande, commande: `dotnet run${' '.repeat(40)}& del x` }])
    ).toThrow('long blanc')
    expect(() => proposerLancement('p1', [{ ...commande, nom: 'API\u200b' }])).toThrow('invisibles')
    expect(() => proposerLancement('p1', [])).toThrow('au moins une')
  })
})

describe('connexion et serveur proposés', () => {
  it('refusent un nom déjà pris et une adresse mal formée', () => {
    expect(() => proposerConnexion({ nom: 'planning', serveur: 'srv' }, ['Planning'])).toThrow(
      'déjà le nom'
    )
    expect(() => proposerConnexion({ nom: 'Planning', serveur: 'srv;x=1' }, [])).toThrow('adresse')
    expect(() => proposerServeur({ nom: 'Essai', hote: 'srv essai' }, [])).toThrow('adresse')
  })

  it('ne gardent rien d’autre que les champs attendus', () => {
    const recu = { nom: ' Planning ', serveur: 'srv', base: ' ', motDePasse: 'x' }
    expect(proposerConnexion(recu, [])).toEqual({
      type: 'connexion',
      champs: { nom: 'Planning', serveur: 'srv', base: null, utilisateur: '' }
    })
  })

  it('un serveur prend le port 22 et ne répète pas un compte', () => {
    expect(
      proposerServeur({ nom: 'Essai', hote: 'srv', utilisateurs: ['app', ' app ', ''] }, [])
    ).toEqual({
      type: 'serveur',
      champs: { nom: 'Essai', hote: 'srv', port: 22, utilisateurs: ['app'] }
    })
  })
})

describe('automatisation proposée', () => {
  const equipe = [{ id: 'lea', nom: 'Léa' }] as unknown as Agent[]
  const recu = {
    nom: 'Point du matin',
    agent: 'lea',
    consigne: 'Fais le point.',
    horaire: { type: 'quotidien', heure: '08:00' } as const
  }

  it('ne porte aucun droit, même demandé', () => {
    const avecDroits = { ...recu, peutModifier: true, accesWeb: true }
    expect(proposerAutomatisation(avecDroits, 'p1', equipe)).toEqual({
      type: 'automatisation',
      champs: {
        nom: 'Point du matin',
        projetId: 'p1',
        agentId: 'lea',
        consigne: 'Fais le point.',
        horaire: { type: 'quotidien', heure: '08:00' }
      }
    })
  })

  it('refuse un agent inconnu et une heure impossible', () => {
    expect(() => proposerAutomatisation({ ...recu, agent: 'Max' }, 'p1', equipe)).toThrow('Max')
    const horaire = { type: 'quotidien', heure: '25:00' } as const
    expect(() => proposerAutomatisation({ ...recu, horaire }, 'p1', equipe)).toThrow('heure')
  })
})
