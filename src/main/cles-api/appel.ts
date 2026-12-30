import { net } from 'electron'
import { SERVICES_API } from '@shared/services-api'
import { collecterSortie } from '../serveurs/sortie'
import { ouvrirCle } from './coffre'
import { adresseDeLAppel, entetesDeLAppel, ErreurApi, reponseMontree, type Methode } from './regles'

// L'appel d'un service avec sa clé, qui n'est déchiffrée qu'ici et ne suit aucune redirection.

const DELAI_MS = 30_000
/** Au-delà, le milieu de la réponse n'est pas gardé : l'agent n'en voit de toute façon que les bouts. */
const BOUT_MAX = 1_000_000

export interface ReponseApi {
  statut: number
  contenu: string
}

export async function appelerService(
  cleId: string,
  methode: Methode,
  chemin: string,
  corps: unknown,
  signal?: AbortSignal
): Promise<ReponseApi> {
  const { nom, service, entete, adresse: base, secrets } = ouvrirCle(cleId)
  const adresse = adresseDeLAppel(service === 'discord_webhook' ? secrets.cle : base, chemin)
  const texte = corps === undefined ? null : JSON.stringify(corps)
  const delai = AbortSignal.timeout(DELAI_MS)
  const arret = signal ? AbortSignal.any([signal, delai]) : delai
  try {
    const heure = service === 'ovh' ? await heureOvh(base, arret) : 0
    // `net` prend le proxy et les certificats de Windows : un service interne peut en dépendre.
    const reponse = await net.fetch(adresse, {
      method: methode,
      headers: {
        Accept: 'application/json',
        ...(texte === null ? {} : { 'Content-Type': 'application/json' }),
        ...entetesDeLAppel({ service, entete, secrets, methode, adresse, corps: texte, heure })
      },
      body: texte ?? undefined,
      redirect: 'error',
      credentials: 'omit',
      cache: 'no-store',
      signal: arret
    })
    return { statut: reponse.status, contenu: reponseMontree(await lireContenu(reponse), secrets) }
  } catch (erreur) {
    if (erreur instanceof ErreurApi) throw erreur
    // Panne de réseau, délai ou redirection : un échec attendu. Le message d'origine, qui peut
    // porter l'adresse, ne sort pas d'ici.
    const motif = erreur instanceof Error ? erreur.message : ''
    if (/redirect/i.test(motif)) {
      throw new ErreurApi(`« ${nom} » renvoie vers une autre adresse, où la clé n'est pas envoyée.`)
    }
    throw new ErreurApi(
      methode === 'GET'
        ? `« ${nom} » ne répond pas.`
        : `« ${nom} » n'a pas répondu : l'envoi a pu être pris en compte, vérifiez avant de recommencer.`
    )
  }
}

/** L'horloge du poste peut être décalée : OVH refuserait la signature. */
async function heureOvh(base: string, signal: AbortSignal): Promise<number> {
  const reponse = await net.fetch(`${base}/v1/auth/time`, { credentials: 'omit', signal })
  const heure = Number(await reponse.text())
  if (!reponse.ok || !Number.isInteger(heure)) throw new Error('heure illisible')
  return heure
}

async function lireContenu(reponse: Response): Promise<string> {
  const type = reponse.headers.get('content-type') ?? ''
  if (type !== '' && !/text|json|xml|javascript|urlencoded/i.test(type)) {
    await reponse.body?.cancel()
    return `[contenu ${type.split(';')[0]}, non affiché]`
  }
  const sortie = collecterSortie(BOUT_MAX, BOUT_MAX)
  if (reponse.body) {
    const lecteur = reponse.body.getReader()
    for (;;) {
      const { done, value } = await lecteur.read()
      if (done) break
      sortie.ajouter(Buffer.from(value))
    }
  }
  return sortie.texte()
}

/** Une lecture sans effet, pour dire à l'utilisateur si sa clé est acceptée. */
export async function essayerCle(cleId: string): Promise<{ reussi: boolean; message: string }> {
  const { service } = ouvrirCle(cleId)
  const { essai } = SERVICES_API[service]
  if (essai === null) return { reussi: false, message: "Ce service n'a pas d'essai connu." }
  try {
    const { statut } = await appelerService(cleId, 'GET', essai, undefined)
    if (statut >= 200 && statut < 300) return { reussi: true, message: 'Clé acceptée.' }
    return statut === 401 || statut === 403
      ? { reussi: false, message: `Clé refusée par le service (${statut}).` }
      : { reussi: false, message: `Le service a répondu par une erreur ${statut}.` }
  } catch (erreur) {
    if (erreur instanceof ErreurApi) return { reussi: false, message: erreur.message }
    throw erreur
  }
}
