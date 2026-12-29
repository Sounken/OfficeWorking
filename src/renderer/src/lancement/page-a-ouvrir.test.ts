import { describe, expect, it } from 'vitest'
import { pageAOuvrir } from './page-a-ouvrir'

const COMMANDES = [
  { nom: 'api', dossier: 'api', commande: 'dotnet run' },
  { nom: 'web', dossier: 'web', commande: 'npm run dev' }
]
const etat = (api: string | null, web: string | null): Parameters<typeof pageAOuvrir>[0] => ({
  commandes: COMMANDES,
  enCours: [
    { nom: 'api', terminalId: '1', adresse: api, filId: 'f' },
    { nom: 'web', terminalId: '2', adresse: web, filId: 'f' }
  ]
})

describe('page ouverte par Run', () => {
  it("préfère l'interface à l'API, qui a souvent répondu la première", () => {
    expect(pageAOuvrir(etat(null, null))).toBeNull()
    expect(pageAOuvrir(etat('http://localhost:5000', null))).toEqual({
      adresse: 'http://localhost:5000',
      definitive: false
    })
    expect(pageAOuvrir(etat('http://localhost:5000', 'http://localhost:5173'))).toEqual({
      adresse: 'http://localhost:5173',
      definitive: true
    })
  })

  it("n'attend rien de plus d'une API seule", () => {
    const seule = { nom: 'api', terminalId: '1', adresse: 'http://localhost:5000', filId: 'f' }
    expect(pageAOuvrir({ commandes: COMMANDES, enCours: [seule] })?.definitive).toBe(true)
  })
})
