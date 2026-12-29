import { StringDecoder } from 'node:string_decoder'
import type { Client, ClientChannel } from 'ssh2'
import type { Serveur } from '@shared/contrat'
import type { Processus } from '../terminal/terminal'
import { DELAI_CONNEXION_MS, ErreurServeur } from './erreurs'
import { ouvrirSession, type Identite } from './ssh'

// La session que l'utilisateur ouvre lui-même sur un serveur, à la manière de MobaXterm. Réservée à
// la page Serveurs : un agent passe par `executerSurServeur`, une commande à la fois, avec accord.

const LIAISON_COUPEE = '\r\n[La liaison avec le serveur a été coupée.]\r\n'

/** Ouvre le shell du compte. Lève une `ErreurServeur` pour un échec attendu. */
export async function ouvrirShell(
  serveur: Serveur,
  identite: Identite,
  taille: { colonnes: number; lignes: number }
): Promise<Processus> {
  const client = await ouvrirSession(serveur, identite)
  return new Promise((resoudre, rejeter) => {
    // La session est ouverte, mais rien n'oblige le serveur à répondre à la demande de terminal.
    const garde = setTimeout(() => {
      client.end()
      rejeter(
        new ErreurServeur(`Le serveur « ${serveur.nom} » n'a pas ouvert de terminal à temps.`)
      )
    }, DELAI_CONNEXION_MS)
    client.on('close', () => {
      clearTimeout(garde)
      rejeter(new ErreurServeur(`Le serveur « ${serveur.nom} » a fermé la connexion.`))
    })
    client.shell(
      { term: 'xterm-256color', cols: taille.colonnes, rows: taille.lignes },
      (erreur, canal) => {
        clearTimeout(garde)
        if (erreur) {
          client.end()
          rejeter(new ErreurServeur(`Le serveur « ${serveur.nom} » refuse d'ouvrir un terminal.`))
          return
        }
        resoudre(processusDuShell(client, canal))
      }
    )
  })
}

function processusDuShell(client: Client, canal: ClientChannel): Processus {
  let sortie: (donnees: string) => void = () => undefined
  const ecouteursDeFin: ((code: number) => void)[] = []
  let codeRetour: number | null = null
  let codeDeFin: number | null = null
  // Une fin normale ferme d'abord le shell ; une panne se voit d'abord sur la liaison.
  let coupee = false
  let arretDemande = false

  function finir(): void {
    if (codeDeFin !== null) return
    const panne = coupee && !arretDemande && codeRetour === null
    if (panne) sortie(LIAISON_COUPEE)
    codeDeFin = codeRetour ?? (panne ? 1 : 0)
    client.end()
    for (const ecouteur of ecouteursDeFin) ecouteur(codeDeFin)
  }

  client.on('error', () => {
    coupee = true
  })
  client.on('end', () => {
    coupee = true
  })
  client.on('close', finir)
  canal.on('exit', (code: number | null) => {
    codeRetour = code
  })
  canal.on('close', finir)
  // Écrire pendant que la session se ferme lève une erreur sur le canal : sans écouteur, elle ferait
  // tomber le processus principal. La fin arrive par `close`.
  canal.on('error', (erreur: Error) => console.error('Terminal distant', erreur.message))

  return {
    surSortie(ecouteur) {
      sortie = ecouteur
      for (const flux of [canal, canal.stderr]) {
        // Un caractère accentué peut arriver coupé entre deux paquets.
        const decodeur = new StringDecoder('utf8')
        flux.on('data', (morceau: Buffer) => ecouteur(decodeur.write(morceau)))
      }
    },
    surFin(ecouteur) {
      if (codeDeFin === null) ecouteursDeFin.push(ecouteur)
      else {
        // Plus tard, comme toute fin : l'appelant n'a pas encore rangé le terminal qu'il ouvre.
        const code = codeDeFin
        queueMicrotask(() => ecouteur(code))
      }
    },
    ecrire(donnees) {
      if (canal.writable) canal.write(donnees)
    },
    redimensionner(colonnes, lignes) {
      if (canal.writable) canal.setWindow(lignes, colonnes, 0, 0)
    },
    arreter() {
      arretDemande = true
      client.end()
    }
  }
}
