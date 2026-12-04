import { describe, expect, it } from 'vitest'
import { analyserAdresseServeur } from './adresse'

describe('analyserAdresseServeur', () => {
  it.each([
    ['srv-sql01', { hote: 'srv-sql01', instance: null, port: null }],
    ['  10.0.0.5  ', { hote: '10.0.0.5', instance: null, port: null }],
    ['srv\\SQLEXPRESS', { hote: 'srv', instance: 'SQLEXPRESS', port: null }],
    ['srv.domaine.local,1433', { hote: 'srv.domaine.local', instance: null, port: 1433 }],
    ['srv , 50000', { hote: 'srv', instance: null, port: 50000 }],
    ['tcp:srv,1433', { hote: 'srv', instance: null, port: 1433 }],
    ['.\\SQLEXPRESS', { hote: 'localhost', instance: 'SQLEXPRESS', port: null }],
    ['(local)', { hote: 'localhost', instance: null, port: null }]
  ])('lit « %s »', (saisie, attendu) => {
    expect(analyserAdresseServeur(saisie)).toEqual(attendu)
  })

  it.each([
    ['', 'vide'],
    ['srv\\inst,1433', 'instance et port ensemble'],
    ['srv,', 'port absent'],
    ['srv,abc', 'port non numérique'],
    ['srv,0', 'port nul'],
    ['srv,70000', 'port hors limites'],
    ['\\inst', 'hôte absent'],
    ['srv\\', 'instance absente'],
    ['srv\\a\\b', 'deux barres'],
    ['srv sql', 'espace dans l’hôte'],
    ['srv;Password=x', 'chaîne de connexion déguisée']
  ])('refuse « %s » (%s)', (saisie) => {
    expect(analyserAdresseServeur(saisie)).toBeNull()
  })
})
