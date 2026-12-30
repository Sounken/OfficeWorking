import { createHash } from 'crypto'
import { describe, expect, it } from 'vitest'
import {
  adresseDeBase,
  adresseDeLAppel,
  appelInterdit,
  entetesDeLAppel,
  masquer,
  reponseMontree,
  verifierSecrets,
  type Appel
} from './regles'

const WEBHOOK = 'https://discord.com/api/webhooks/123/aB-c_9'

describe('où part un appel', () => {
  it('garde le dossier du service, sans barre finale ni paramètre', () => {
    expect(adresseDeBase('gitea', ' https://git.exemple.fr/forge/?a=1#b ')).toBe(
      'https://git.exemple.fr/forge'
    )
    expect(adresseDeBase('ovh', 'https://ailleurs.exemple.fr')).toBe('https://eu.api.ovh.com')
  })

  it('refuse une adresse sans site ou avec un identifiant', () => {
    for (const saisie of [
      'git.exemple.fr',
      'file:///c:/x',
      'https://moi@git.exemple.fr',
      'http://localhost:3000',
      'http://127.1/x',
      'http://[::1]',
      'http://0.0.0.0:80',
      'http://a.localhost',
      'http://[::ffff:127.0.0.1]'
    ]) {
      expect(() => adresseDeBase('gitea', saisie), saisie).toThrow()
    }
  })

  it('ajoute le chemin et ses paramètres', () => {
    expect(adresseDeLAppel('https://a.fr/forge', '/api/v1/user?page=2')).toBe(
      'https://a.fr/forge/api/v1/user?page=2'
    )
    expect(adresseDeLAppel(WEBHOOK, '')).toBe(WEBHOOK)
    expect(adresseDeLAppel(WEBHOOK, '?wait=true')).toBe(`${WEBHOOK}?wait=true`)
  })

  it('ne laisse pas la clé partir ailleurs', () => {
    const cas = [
      'https://pirate.fr/',
      '@pirate.fr/',
      '.pirate.fr/',
      ':8080/',
      '/../autre',
      '/%2e%2e/autre',
      '/..\\autre',
      '\\\\pirate.fr',
      '/x\n/y',
      '/..%2Fautre',
      '/a%252F..%255Cautre'
    ]
    const passes = cas.filter((chemin) => {
      try {
        adresseDeLAppel('https://a.fr/forge', chemin)
        return true
      } catch {
        return false
      }
    })
    expect(passes).toEqual([])
    expect(new URL(adresseDeLAppel('https://a.fr', '//pirate.fr/x')).host).toBe('a.fr')
  })
})

describe('les services interdits aux agents', () => {
  const valeur = { basesProtegees: ['Dossiers'], sitesInterdits: ['metier.exemple.fr'] }
  const interdit = (base: string, chemin: string): boolean =>
    appelInterdit(base, chemin, { ok: true, valeur })

  it('le sont par le site comme par le chemin', () => {
    expect(interdit('https://metier.exemple.fr', '/')).toBe(true)
    expect(interdit('https://serveur.exemple.fr', '/dossiers/api/actes')).toBe(true)
    expect(interdit('https://serveur.exemple.fr', '/%64ossiers/api')).toBe(true)
    expect(interdit('https://serveur.exemple.fr', '/x%2Fdossiers%2Fapi')).toBe(true)
    expect(interdit('https://serveur.exemple.fr', '/planka/api/cards')).toBe(false)
    expect(interdit(WEBHOOK, '')).toBe(false)
  })

  it('le sont tous si la liste est illisible', () => {
    expect(appelInterdit(WEBHOOK, '', { ok: false, erreur: 'x' })).toBe(true)
  })
})

describe('ce qui signe un appel', () => {
  const appel = (reste: Partial<Appel>): Appel => ({
    service: 'autre',
    entete: null,
    secrets: { cle: 'K' },
    methode: 'GET',
    adresse: 'https://a.fr/x',
    corps: null,
    heure: 0,
    ...reste
  })

  it('suit l’usage de chaque service', () => {
    expect(entetesDeLAppel(appel({ service: 'planka' }))).toEqual({ 'X-Api-Key': 'K' })
    expect(entetesDeLAppel(appel({ service: 'gitea' }))).toEqual({ Authorization: 'token K' })
    expect(entetesDeLAppel(appel({ service: 'discord' }))).toMatchObject({
      Authorization: 'Bot K'
    })
    expect(entetesDeLAppel(appel({ entete: 'Authorization: Bearer' }))).toEqual({
      Authorization: 'Bearer K'
    })
    expect(entetesDeLAppel(appel({ entete: 'X-Cle:' }))).toEqual({ 'X-Cle': 'K' })
    expect(() => entetesDeLAppel(appel({ entete: 'sans deux-points' }))).toThrow()
  })

  it('signe pour OVH le secret, le consommateur, la méthode, l’adresse, le corps et l’heure', () => {
    const entetes = entetesDeLAppel(
      appel({
        service: 'ovh',
        secrets: { application: 'AK', secret: 'AS', consommateur: 'CK' },
        methode: 'POST',
        adresse: 'https://eu.api.ovh.com/v1/me',
        corps: '{"a":1}',
        heure: 1700000000
      })
    )
    const attendu = createHash('sha1')
      .update('AS+CK+POST+https://eu.api.ovh.com/v1/me+{"a":1}+1700000000')
      .digest('hex')
    expect(entetes).toEqual({
      'X-Ovh-Application': 'AK',
      'X-Ovh-Consumer': 'CK',
      'X-Ovh-Timestamp': '1700000000',
      'X-Ovh-Signature': `$1$${attendu}`
    })
    expect(JSON.stringify(entetes)).not.toContain('AS')
  })
})

describe('les clés', () => {
  it('refuse une clé absente, coupée en deux ou un webhook d’ailleurs', () => {
    expect(verifierSecrets('gitea', { cle: ' abc ' })).toEqual({ cle: 'abc' })
    expect(() => verifierSecrets('ovh', { application: 'a', secret: 'b' })).toThrow('Consumer Key')
    expect(() => verifierSecrets('gitea', { cle: 'a b' })).toThrow('inattendu')
    expect(verifierSecrets('discord_webhook', { cle: WEBHOOK }).cle).toBe(WEBHOOK)
    expect(() =>
      verifierSecrets('discord_webhook', { cle: 'https://pirate.fr/api/webhooks/1/a' })
    ).toThrow('webhook')
  })

  it('ne ressortent pas d’une réponse, ni la fin d’un webhook', () => {
    expect(masquer('reçu : SECRET1 et SECRET2', { a: 'SECRET1', b: 'SECRET2' })).toBe(
      'reçu : … et …'
    )
    expect(masquer(`{"fin":"aB-c_9","url":"${WEBHOOK}"}`, { cle: WEBHOOK })).toBe(
      '{"fin":"…","url":"…"}'
    )
    expect(masquer(JSON.stringify({ a: 'k/"1' }).replaceAll('/', '\\/'), { cle: 'k/"1' })).toBe(
      '{"a":"…"}'
    )
  })

  it('ne ressortent pas coupées d’une longue réponse', () => {
    const secret = 'S'.repeat(40)
    for (const avant of [9_980, 20_000, 30_000]) {
      const lu = reponseMontree('x'.repeat(avant) + secret + 'y'.repeat(20_000), { cle: secret })
      expect(lu).not.toContain('S')
    }
  })
})
