import { createHash } from 'crypto'
import { SERVICES_API, type ServiceApi } from '@shared/services-api'
import type { LectureGardeFous } from '../accords/garde-fous'
import { estLocale } from '../navigateur/adresses'
import { interdictionDuSite, partiesDuChemin } from '../navigateur/interdits'
import { collecterSortie } from '../serveurs/sortie'

// Ce que l'application fait d'une clé : où l'appel part, et ce qui le signe. Fonctions pures.

/** Un refus attendu. Son texte peut aller à un agent : il cite le nom donné à la clé, jamais
 *  l'adresse du service ni la clé. */
export class ErreurApi extends Error {
  override name = 'ErreurApi'
}

export type Methode = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
export type Secrets = Record<string, string>

/** Ce que Discord exige d'un appel, sous peine de le bloquer. */
const AGENT_DISCORD = 'DiscordBot (https://localhost, 1.0)'
const WEBHOOK =
  /^https:\/\/(?:(?:ptb|canary)\.)?discord(?:app)?\.com\/api\/(?:v\d+\/)?webhooks\/\d+\/[\w-]+$/
/** Les autres façons d'écrire l'adresse de ce poste. */
const CE_POSTE = /^(?:0\.0\.0\.0|\[::\]|\[::ffff:7f[0-9a-f:]+\]|(?:.+\.)?localhost\.?)$/i
const ENTETE = /^([A-Za-z][A-Za-z0-9-]{0,59}):\s*([\x21-\x7e]{0,40})$/

/** L'adresse de base saisie, sans barre finale ni paramètre. Le chemin est gardé : un service peut
 *  vivre sous un dossier de son site. */
export function adresseDeBase(service: ServiceApi, saisie: string): string {
  const imposee = SERVICES_API[service].adresse
  if (imposee !== null) return imposee
  const url = URL.parse(saisie.trim())
  if (!url || !['http:', 'https:'].includes(url.protocol)) {
    throw new ErreurApi("L'adresse du service doit commencer par http:// ou https://.")
  }
  if (url.username || url.password) {
    throw new ErreurApi("L'adresse du service ne doit pas contenir d'identifiant.")
  }
  if (estLocale(url.href) || CE_POSTE.test(url.hostname)) {
    throw new ErreurApi(
      "L'adresse ne peut pas être celle de ce poste : un programme lancé par un agent pourrait y recevoir la clé."
    )
  }
  return `${url.origin}${url.pathname}`.replace(/\/+$/, '')
}

/** « Authorization: Bearer » : le nom de l'en-tête, puis ce qui précède la clé. */
export function lireEntete(saisie: string): { nom: string; prefixe: string } {
  const lu = ENTETE.exec(saisie.trim())
  if (!lu) {
    throw new ErreurApi(
      `L'en-tête « ${saisie.trim()} » n'est pas valide : écrivez son nom, deux-points, puis ce qui précède la clé.`
    )
  }
  return { nom: lu[1], prefixe: lu[2] }
}

/** Les clés saisies, telles qu'elles partiront dans un en-tête : ni espace, ni accent. */
export function verifierSecrets(service: ServiceApi, saisis: Secrets): Secrets {
  const secrets: Secrets = {}
  for (const { nom, libelle } of SERVICES_API[service].secrets) {
    const valeur = (saisis[nom] ?? '').trim()
    if (valeur === '') throw new ErreurApi(`« ${libelle} » est obligatoire.`)
    if (!/^[\x21-\x7e]{1,2000}$/.test(valeur)) {
      throw new ErreurApi(
        `« ${libelle} » contient un espace ou un caractère inattendu : copiez-le de nouveau.`
      )
    }
    secrets[nom] = valeur
  }
  if (service === 'discord_webhook' && !WEBHOOK.test(secrets.cle)) {
    throw new ErreurApi(
      "Ce n'est pas l'adresse d'un webhook Discord : elle commence par https://discord.com/api/webhooks/."
    )
  }
  return secrets
}

/** L'adresse complète d'un appel. L'agent choisit le chemin, jamais le site : la clé partirait
 *  sinon ailleurs que là où l'utilisateur l'a donnée. */
export function adresseDeLAppel(base: string, chemin: string): string {
  if (!/^(?:$|[/?])/.test(chemin)) {
    throw new ErreurApi('Le chemin doit commencer par « / », sans l’adresse du service.')
  }
  // `URL` les retire : le chemin appelé ne serait plus celui que l'utilisateur a lu.
  if (/\p{C}/u.test(chemin)) {
    throw new ErreurApi('Le chemin contient des caractères invisibles : retire-les.')
  }
  const racine = new URL(base)
  const url = URL.parse(base + chemin)
  const dossier = racine.pathname.replace(/\/+$/, '')
  const reste =
    url !== null &&
    url.origin === racine.origin &&
    (url.pathname.replace(/\/+$/, '') === dossier || url.pathname.startsWith(`${dossier}/`)) &&
    !partiesDuChemin(url.pathname).includes('..')
  if (!reste) throw new ErreurApi('Ce chemin sort du service auquel la clé est donnée.')
  url.hash = ''
  return url.href
}

/** Le chemin compte autant que le site : l'API d'un logiciel métier écrit dans sa base, et peut
 *  vivre sur le même serveur qu'un service permis. */
export function appelInterdit(base: string, chemin: string, gardeFous: LectureGardeFous): boolean {
  return interdictionDuSite(adresseDeLAppel(base, chemin), gardeFous) !== null
}

export interface Appel {
  service: ServiceApi
  /** Seulement pour un service « Autre ». */
  entete: string | null
  secrets: Secrets
  methode: Methode
  adresse: string
  corps: string | null
  /** L'heure du service en secondes, que la signature d'OVH contient. */
  heure: number
}

/** Les en-têtes qui font reconnaître l'appel. */
export function entetesDeLAppel(appel: Appel): Record<string, string> {
  const { service, secrets } = appel
  switch (service) {
    case 'planka':
      return { 'X-Api-Key': secrets.cle }
    case 'gitea':
      return { Authorization: `token ${secrets.cle}` }
    case 'discord':
      return { Authorization: `Bot ${secrets.cle}`, 'User-Agent': AGENT_DISCORD }
    case 'discord_webhook':
      return { 'User-Agent': AGENT_DISCORD }
    case 'ovh':
      return {
        'X-Ovh-Application': secrets.application,
        'X-Ovh-Consumer': secrets.consommateur,
        'X-Ovh-Timestamp': `${appel.heure}`,
        'X-Ovh-Signature': signatureOvh(appel)
      }
    case 'autre': {
      const { nom, prefixe } = lireEntete(appel.entete ?? '')
      return { [nom]: prefixe === '' ? secrets.cle : `${prefixe} ${secrets.cle}` }
    }
  }
}

/** Le calcul demandé par OVH, tel que le fait son client officiel (`node-ovh`). */
function signatureOvh({ secrets, methode, adresse, corps, heure }: Appel): string {
  const signe = [secrets.secret, secrets.consommateur, methode, adresse, corps ?? '', heure]
  return `$1$${createHash('sha1').update(signe.join('+')).digest('hex')}`
}

/** Un service qui répéterait la clé reçue ne doit pas la faire lire à un agent. */
export function masquer(texte: string, secrets: Secrets): string {
  const caches = Object.values(secrets).flatMap((secret) => {
    // La clé d'un webhook est la fin de son adresse, et Discord la rend seule.
    const formes = WEBHOOK.test(secret)
      ? [secret, secret.slice(secret.lastIndexOf('/') + 1)]
      : [secret]
    // En JSON, un service peut écrire « \/ » pour « / ».
    return formes.flatMap((forme) => {
      const json = JSON.stringify(forme).slice(1, -1)
      return [forme, json, json.replaceAll('/', '\\/')]
    })
  })
  return caches.reduce((lu, secret) => lu.replaceAll(secret, '…'), texte)
}

/** Masquée avant d'être raccourcie : une clé à cheval sur la coupure sortirait sinon en partie. */
export function reponseMontree(texte: string, secrets: Secrets): string {
  const sortie = collecterSortie()
  sortie.ajouter(Buffer.from(masquer(texte, secrets)))
  return sortie.texte()
}
