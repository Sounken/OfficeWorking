import { describe, expect, it } from 'vitest'
import { traduireErreurPilote } from './erreurs'

// Les erreurs du pilote mssql portent un nom de classe et un code : on les imite ici.
function erreurPilote(nom: string, code: string, message = 'texte du pilote'): Error {
  return Object.assign(new Error(message), { name: nom, code })
}

function phrase(erreur: unknown): string | undefined {
  return traduireErreurPilote(erreur, 'Production')?.message
}

describe('traduireErreurPilote', () => {
  it('traduit les échecs de connexion attendus en citant le seul nom de la connexion', () => {
    expect(phrase(erreurPilote('ConnectionError', 'ELOGIN', "Login failed for user 'sa'."))).toBe(
      "Le serveur de la connexion « Production » refuse l'ouverture de session : vérifiez l'utilisateur, le mot de passe et la base."
    )
    expect(phrase(erreurPilote('ConnectionError', 'ETIMEOUT'))).toBe(
      "Le serveur de la connexion « Production » n'a pas répondu dans les 15 secondes."
    )
    expect(phrase(erreurPilote('ConnectionError', 'EINSTLOOKUP'))).toContain('instance nommée')
  })

  it('ne laisse jamais passer le texte du pilote, qui cite le serveur', () => {
    const message = phrase(
      erreurPilote(
        'ConnectionError',
        'ESOCKET',
        'Failed to connect to srv-sql01:1433 - ECONNREFUSED'
      )
    )
    expect(message).toBe('Le serveur de la connexion « Production » est injoignable.')
  })

  it('reconnaît un échec de négociation TLS avec un serveur ancien', () => {
    const message = phrase(
      erreurPilote(
        'ConnectionError',
        'ESOCKET',
        'routines:ssl_choose_client_version:unsupported protocol'
      )
    )
    expect(message).toContain("décochez « Chiffrer l'échange »")
  })

  it('reconnaît un certificat que le poste ne sait pas vérifier', () => {
    const message = phrase(
      erreurPilote('ConnectionError', 'ESOCKET', 'self-signed certificate in certificate chain')
    )
    expect(message).toContain('cochez « Accepter un certificat non vérifié »')
  })

  it('traduit le délai de requête dépassé', () => {
    expect(phrase(erreurPilote('RequestError', 'ETIMEOUT'))).toBe(
      'La requête a dépassé le délai de 30 secondes : affinez-la.'
    )
  })

  it('rend à l’agent le message de SQL Server pour qu’il corrige sa requête', () => {
    expect(phrase(erreurPilote('RequestError', 'EREQUEST', "Invalid column name 'nmo'"))).toBe(
      "SQL Server a refusé la requête : Invalid column name 'nmo'."
    )
  })

  it('laisse remonter les anomalies', () => {
    expect(phrase(erreurPilote('ConnectionError', 'EDRIVER'))).toBeUndefined()
    expect(phrase(erreurPilote('RequestError', 'ECANCEL'))).toBeUndefined()
    expect(phrase(erreurPilote('TransactionError', 'EABORT'))).toBeUndefined()
    expect(phrase(new TypeError('x'))).toBeUndefined()
    expect(phrase('texte')).toBeUndefined()
  })
})
