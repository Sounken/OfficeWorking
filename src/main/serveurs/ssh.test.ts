import { createHash } from 'node:crypto'
import { createServer, type AddressInfo } from 'node:net'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { Server, utils } from 'ssh2'
import type { Serveur } from '@shared/contrat'
import { ErreurEmpreinte, ErreurServeur } from './erreurs'
import { essayerSession, executerSurServeur, type OptionsCommande } from './ssh'
import { ouvrirShell } from './terminal-distant'

// Un vrai serveur SSH sur ce poste, avec un compte et des commandes factices.

const COMPTE = { utilisateur: 'agent', motDePasse: '<exemple>' }
const cle = utils.generateKeyPairSync('ed25519')
const empreinte = `SHA256:${createHash('sha256')
  .update((utils.parseKey(cle.public) as { getPublicSSH(): Buffer }).getPublicSSH())
  .digest('base64')
  .replace(/=+$/, '')}`

let distant: Server
let serveur: Serveur
/** Ce que le serveur a vu passer. */
let motsDePasseRecus: string[]
let commandesRecues: string[]
let signauxRecus: string[]
let taillesRecues: string[]

beforeEach(async () => {
  motsDePasseRecus = []
  commandesRecues = []
  signauxRecus = []
  taillesRecues = []
  distant = new Server({ hostKeys: [cle.private] }, (client) => {
    client.on('error', () => undefined)
    client.on('authentication', (essai) => {
      if (essai.method !== 'password') return essai.reject(['password'])
      motsDePasseRecus.push(essai.password)
      if (essai.password === COMPTE.motDePasse) essai.accept()
      else essai.reject(['password'])
    })
    client.on('session', (accepter) => {
      const session = accepter()
      session.on('signal', (_accepter, _refuser, info) => signauxRecus.push(info.name))
      session.on('pty', (accepterPty, _refuser, { cols, rows }) => {
        taillesRecues.push(`${cols}x${rows}`)
        accepterPty()
      })
      session.on('window-change', (_accepter, _refuser, { cols, rows }) => {
        taillesRecues.push(`${cols}x${rows}`)
      })
      session.on('shell', (accepterShell) => {
        const flux = accepterShell()
        // « é » coupé entre deux paquets.
        flux.write(Buffer.from([0x70, 0x72, 0xc3]))
        setTimeout(() => flux.write(Buffer.from([0xa9, 0x74])), 20)
        flux.on('data', (donnees: Buffer) => {
          const texte = donnees.toString()
          if (texte === 'exit\r') {
            flux.exit(4)
            flux.end()
          } else if (texte === 'couper\r') client.end()
          else flux.write(`[${texte}]`)
        })
      })
      session.on('exec', (accepterExec, _refuser, info) => {
        commandesRecues.push(info.command)
        const flux = accepterExec()
        if (info.command === 'attendre') return
        if (info.command === 'couper') return void client.end()
        flux.write('bonjour\n')
        flux.stderr.write('attention\n')
        flux.exit(3)
        flux.end()
      })
    })
  })
  await new Promise<void>((pret) => distant.listen(0, '127.0.0.1', pret))
  serveur = {
    id: 's1',
    nom: 'Essai',
    hote: '127.0.0.1',
    port: (distant.address() as AddressInfo).port,
    empreinte,
    comptes: [{ id: 'c1', utilisateur: 'agent' }]
  }
})

afterEach(() => {
  distant.close()
})

const options = (delaiMs = 5000, signal = new AbortController().signal): OptionsCommande => ({
  delaiMs,
  signal
})

describe('session SSH', () => {
  it('rend la sortie, la sortie d’erreur et le code de retour', async () => {
    const resultat = await executerSurServeur(serveur, COMPTE, 'dire bonjour', options())
    expect(resultat).toEqual({
      sortie: 'bonjour\n',
      erreurs: 'attention\n',
      codeRetour: 3,
      arret: null
    })
    expect(commandesRecues).toEqual(['dire bonjour'])
  })

  it('essayer une session ne lance rien', async () => {
    await essayerSession(serveur, COMPTE)
    expect(commandesRecues).toEqual([])
  })

  it('n’envoie pas le mot de passe à un serveur non reconnu ou dont la clé a changé', async () => {
    for (const connue of [null, `SHA256:${'a'.repeat(43)}`]) {
      const echec = await essayerSession({ ...serveur, empreinte: connue }, COMPTE).catch(
        (erreur: unknown) => erreur
      )
      expect(echec).toBeInstanceOf(ErreurEmpreinte)
      expect((echec as ErreurEmpreinte).empreinte).toBe(empreinte)
    }
    expect(motsDePasseRecus).toEqual([])
  })

  it('dit en clair un mot de passe refusé et un serveur injoignable, sans citer l’adresse', async () => {
    const refus = essayerSession(serveur, { ...COMPTE, motDePasse: '<faux>' })
    await expect(refus).rejects.toThrow("refuse l'ouverture de session")
    await expect(refus).rejects.toBeInstanceOf(ErreurServeur)
    const ferme = { ...serveur, port: 1 }
    const absent = essayerSession(ferme, COMPTE)
    await expect(absent).rejects.toThrow('« Essai » est injoignable')
    await expect(absent).rejects.not.toThrow('127.0.0.1')
  })

  it('dit en clair qu’un autre service répond sur ce port', async () => {
    const autre = createServer((prise) => prise.end('bonjour\r\n'))
    await new Promise<void>((pret) => autre.listen(0, '127.0.0.1', pret))
    const port = (autre.address() as AddressInfo).port
    await expect(essayerSession({ ...serveur, port }, COMPTE)).rejects.toThrow('SSH sur ce port')
    autre.close()
  })

  it('arrête une commande au bout du délai ou avec le tour, en le demandant au serveur', async () => {
    const lente = await executerSurServeur(serveur, COMPTE, 'attendre', options(300))
    expect(lente).toMatchObject({ codeRetour: null, arret: 'delai' })
    const tour = new AbortController()
    setTimeout(() => tour.abort(), 300)
    const annulee = await executerSurServeur(
      serveur,
      COMPTE,
      'attendre',
      options(5000, tour.signal)
    )
    expect(annulee).toMatchObject({ codeRetour: null, arret: 'annulation' })
    await expect.poll(() => signauxRecus).toEqual(['TERM', 'TERM'])
  })

  it('un tour déjà arrêté ne lance rien', async () => {
    const resultat = await executerSurServeur(
      serveur,
      COMPTE,
      'dire bonjour',
      options(5000, AbortSignal.abort())
    )
    expect(resultat.arret).toBe('annulation')
    expect(commandesRecues).toEqual([])
  })

  it('ouvre un shell : sortie entière, saisie, taille et code de fin', async () => {
    const shell = await ouvrirShell(serveur, COMPTE, { colonnes: 80, lignes: 24 })
    let sortie = ''
    shell.surSortie((donnees) => (sortie += donnees))
    const fin = new Promise<number>((fini) => shell.surFin(fini))
    await expect.poll(() => sortie).toBe('prét')
    shell.redimensionner(120, 40)
    await expect.poll(() => taillesRecues).toEqual(['80x24', '120x40'])
    shell.ecrire('ls')
    await expect.poll(() => sortie).toBe('prét[ls]')
    shell.ecrire('exit\r')
    expect(await fin).toBe(4)
    expect(sortie).toBe('prét[ls]')
    // Sans effet sur une session finie, et sans erreur.
    shell.ecrire('trop tard')
    shell.redimensionner(80, 24)
  })

  it('un shell coupé par le serveur le dit ; fermé par l’utilisateur, il finit sans message', async () => {
    const coupe = await ouvrirShell(serveur, COMPTE, { colonnes: 80, lignes: 24 })
    let sortie = ''
    coupe.surSortie((donnees) => (sortie += donnees))
    const finCoupee = new Promise<number>((fini) => coupe.surFin(fini))
    coupe.ecrire('couper\r')
    expect(await finCoupee).toBe(1)
    expect(sortie).toContain('a été coupée')

    const ferme = await ouvrirShell(serveur, COMPTE, { colonnes: 80, lignes: 24 })
    let sortieFermee = ''
    ferme.surSortie((donnees) => (sortieFermee += donnees))
    const finDemandee = new Promise<number>((fini) => ferme.surFin(fini))
    ferme.arreter()
    expect(await finDemandee).toBe(0)
    expect(sortieFermee).not.toContain('coupée')
  })

  it('un shell n’envoie pas le mot de passe à un serveur dont la clé a changé', async () => {
    const autre = { ...serveur, empreinte: `SHA256:${'a'.repeat(43)}` }
    await expect(ouvrirShell(autre, COMPTE, { colonnes: 80, lignes: 24 })).rejects.toBeInstanceOf(
      ErreurEmpreinte
    )
    expect(motsDePasseRecus).toEqual([])
  })

  it('une liaison coupée en cours de commande est un échec, pas un succès', async () => {
    await expect(executerSurServeur(serveur, COMPTE, 'couper', options())).rejects.toBeInstanceOf(
      ErreurServeur
    )
  })
})
