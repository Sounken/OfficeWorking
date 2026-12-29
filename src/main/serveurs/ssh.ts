import { createHash } from 'node:crypto'
import type { Client, ClientChannel } from 'ssh2'
import type { Serveur } from '@shared/contrat'
import { DELAI_CONNEXION_MS, ErreurEmpreinte, ErreurServeur, traduireErreurSsh } from './erreurs'
import { collecterSortie } from './sortie'

// Une session SSH par commande d'agent, refermée aussitôt : rien ne reste ouvert sur le serveur.
// Seul le terminal de l'utilisateur garde la sienne (`terminal-distant.ts`). La clé du serveur est
// vérifiée avant l'envoi du mot de passe.

/** Sans réponse du serveur pendant trois fois ce délai, la session est tenue pour coupée. */
const INTERVALLE_PRESENCE_MS = 15_000

export interface ResultatCommande {
  sortie: string
  erreurs: string
  /** `null` : la commande n'a pas fini d'elle-même (signal, délai dépassé, tour arrêté). */
  codeRetour: number | null
  arret: 'delai' | 'annulation' | null
}

/** Le compte qui ouvre la session. */
export interface Identite {
  utilisateur: string
  motDePasse: string
}

export interface OptionsCommande {
  delaiMs: number
  signal: AbortSignal
}

/** Ouvre une session puis la referme, sans rien lancer sur le serveur. */
export async function essayerSession(serveur: Serveur, identite: Identite): Promise<void> {
  const client = await ouvrirSession(serveur, identite)
  client.end()
}

export async function executerSurServeur(
  serveur: Serveur,
  identite: Identite,
  commande: string,
  options: OptionsCommande
): Promise<ResultatCommande> {
  const client = await ouvrirSession(serveur, identite)
  try {
    if (options.signal.aborted) {
      return { sortie: '', erreurs: '', codeRetour: null, arret: 'annulation' }
    }
    return await lancer(client, serveur.nom, commande, options)
  } finally {
    client.end()
  }
}

/** Chargée à la première connexion : une installation où elle manque ou s'est abîmée perd les
 *  serveurs, pas toute l'application, qui s'arrêtait au démarrage sur cette erreur. */
async function chargerBibliotheque(): Promise<typeof import('ssh2')> {
  try {
    return await import('ssh2')
  } catch (erreur) {
    console.error('Bibliothèque SSH illisible', erreur)
    throw new ErreurServeur(
      "La connexion aux serveurs est indisponible : un composant de l'application (ssh2) manque ou est abîmé. Réinstallez l'application."
    )
  }
}

export async function ouvrirSession(serveur: Serveur, identite: Identite): Promise<Client> {
  const { Client } = await chargerBibliotheque()
  return new Promise((resoudre, rejeter) => {
    const client = new Client()
    let refusDeCle: ErreurEmpreinte | null = null

    // L'écouteur d'erreur reste posé après l'ouverture : sans lui, une erreur tardive ferait tomber
    // le processus principal. Une promesse déjà tenue ignore les appels suivants.
    client.on('error', (erreur) => {
      rejeter(refusDeCle ?? traduireErreurSsh(erreur, serveur.nom) ?? erreur)
    })
    client.on('close', () => {
      rejeter(
        refusDeCle ?? new ErreurServeur(`Le serveur « ${serveur.nom} » a fermé la connexion.`)
      )
    })
    client.on('ready', () => resoudre(client))
    client.connect({
      host: serveur.hote,
      port: serveur.port,
      username: identite.utilisateur,
      password: identite.motDePasse,
      authHandler: ['password'],
      readyTimeout: DELAI_CONNEXION_MS,
      keepaliveInterval: INTERVALLE_PRESENCE_MS,
      hostVerifier: (cle: Buffer) => {
        const empreinte = empreinteDe(cle)
        if (empreinte === serveur.empreinte) return true
        refusDeCle = new ErreurEmpreinte(
          serveur.empreinte === null
            ? `L'identité du serveur « ${serveur.nom} » n'a pas encore été reconnue par l'utilisateur, dans la page Serveurs.`
            : `Le serveur « ${serveur.nom} » ne présente plus la même clé : il a été réinstallé, ou un autre répond à sa place.`,
          empreinte
        )
        return false
      }
    })
  })
}

/** Même écriture que `ssh-keygen -lf`, pour que l'utilisateur puisse comparer. */
function empreinteDe(cle: Buffer): string {
  return `SHA256:${createHash('sha256').update(cle).digest('base64').replace(/=+$/, '')}`
}

function lancer(
  client: Client,
  nomServeur: string,
  commande: string,
  { delaiMs, signal }: OptionsCommande
): Promise<ResultatCommande> {
  return new Promise((resoudre, rejeter) => {
    const sortie = collecterSortie()
    const erreurs = collecterSortie()
    let canal: ClientChannel | null = null
    let codeRetour: number | null = null

    const conclure = (arret: ResultatCommande['arret']): void => {
      clearTimeout(minuterie)
      signal.removeEventListener('abort', annuler)
      resoudre({ sortie: sortie.texte(), erreurs: erreurs.texte(), codeRetour, arret })
    }
    const interrompre = (arret: 'delai' | 'annulation'): void => {
      // Fermer la session n'arrête pas forcément la commande : on le demande d'abord. La
      // bibliothèque n'envoie rien si l'entrée de la commande est fermée : elle reste donc ouverte,
      // et une commande qui attend une réponse finit par le délai.
      canal?.signal('TERM')
      conclure(arret)
    }
    const annuler = (): void => interrompre('annulation')
    const minuterie = setTimeout(() => interrompre('delai'), delaiMs)
    signal.addEventListener('abort', annuler, { once: true })

    client.on('close', () => {
      clearTimeout(minuterie)
      signal.removeEventListener('abort', annuler)
      rejeter(
        new ErreurServeur(
          `La liaison avec le serveur « ${nomServeur} » a été coupée : la commande a pu s'exécuter en partie.`
        )
      )
    })

    client.exec(commande, (erreur, flux) => {
      if (erreur) {
        clearTimeout(minuterie)
        signal.removeEventListener('abort', annuler)
        rejeter(new ErreurServeur(`Le serveur « ${nomServeur} » refuse d'exécuter une commande.`))
        return
      }
      canal = flux
      flux.on('data', (morceau: Buffer) => sortie.ajouter(morceau))
      flux.stderr.on('data', (morceau: Buffer) => erreurs.ajouter(morceau))
      flux.on('exit', (code: number | null) => {
        codeRetour = code
      })
      flux.on('close', () => conclure(null))
    })
  })
}
