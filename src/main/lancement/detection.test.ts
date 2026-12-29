import { describe, expect, it } from 'vitest'
import { adresseAnnoncee, commandesTrouvees, type DossierLu } from './detection'

const lu = (partiel: Partial<DossierLu>): DossierLu => ({
  dossier: '',
  paquet: null,
  projetsDotnet: [],
  gestionnaire: 'npm',
  ...partiel
})

describe('commandes qui lancent un projet', () => {
  it("trouve l'API .NET et l'interface d'un même projet", () => {
    const commandes = commandesTrouvees('Planning', [
      lu({
        dossier: 'src/Api',
        projetsDotnet: [
          { nom: 'Api.csproj', contenu: '<Project Sdk="Microsoft.NET.Sdk.Web">' },
          { nom: 'Outils.csproj', contenu: '<Project Sdk="Microsoft.NET.Sdk">' }
        ]
      }),
      lu({
        dossier: 'front',
        gestionnaire: 'pnpm',
        paquet: '{"scripts":{"build":"x","dev":"vite"}}'
      })
    ])
    expect(commandes).toEqual([
      { nom: 'Api', dossier: 'src/Api', commande: 'dotnet watch run --project "Api.csproj"' },
      { nom: 'front', dossier: 'front', commande: 'pnpm run dev' }
    ])
  })

  it('préfère le script de développement, et porte le nom du projet à sa racine', () => {
    const paquet = '{"scripts":{"start":"node .","dev":"vite"}}'
    expect(commandesTrouvees('Site', [lu({ paquet })])).toEqual([
      { nom: 'Site', dossier: '', commande: 'npm run dev' }
    ])
  })

  it('donne un nom à chacune, même à deux dossiers du même nom', () => {
    const paquet = '{"scripts":{"dev":"vite"}}'
    const api = [{ nom: 'Api.csproj', contenu: '<Project Sdk="Microsoft.NET.Sdk.Web">' }]
    const noms = commandesTrouvees('X', [
      lu({ dossier: 'apps/web', paquet }),
      lu({ dossier: 'packages/web', paquet }),
      lu({ dossier: 'Api', paquet, projetsDotnet: api })
    ]).map(({ nom }) => nom)
    expect(noms).toEqual(['apps/web', 'packages/web', 'Api', 'Api (2)'])
  })

  it('ne propose rien sans script de lancement ou avec un fichier abîmé', () => {
    expect(commandesTrouvees('X', [lu({ paquet: '{"scripts":{"test":"vitest"}}' })])).toEqual([])
    expect(commandesTrouvees('X', [lu({ paquet: '{oups' })])).toEqual([])
  })
})

describe('adresse annoncée par un serveur local', () => {
  it('lit celle de Vite malgré les couleurs', () => {
    const sortie =
      '  \u001b[32m➜\u001b[39m  Local:   \u001b[36mhttp://localhost:\u001b[1m5173\u001b[22m/\u001b[39m\r\n'
    expect(adresseAnnoncee(sortie)).toBe('http://localhost:5173/')
  })

  it('lit celle de .NET, et passe « toutes les interfaces » en localhost', () => {
    expect(adresseAnnoncee('Now listening on: https://localhost:7001\r\n')).toBe(
      'https://localhost:7001'
    )
    expect(adresseAnnoncee('listening on http://0.0.0.0:3000.\r\n')).toBe('http://localhost:3000')
    expect(adresseAnnoncee('http://[::]:8080\n')).toBe('http://localhost:8080')
  })

  it('attend la fin de la ligne, que le terminal de Windows marque en déplaçant le curseur', () => {
    const debut = 'Local:   http://localhost:51'
    expect(adresseAnnoncee(debut)).toBeNull()
    expect(adresseAnnoncee(`${debut}99/\u001b[8;1H\u001b[?25h`)).toBe('http://localhost:5199/')
  })

  it("ignore une adresse qui n'est pas sur ce poste", () => {
    expect(adresseAnnoncee('https://vite.dev/guide http://localhost.exemple.fr/x\n')).toBeNull()
  })
})
