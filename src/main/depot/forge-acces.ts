import { net } from 'electron'
import type { LecturePr, ResultatDepot } from '@shared/contrat'
import {
  adresseApi,
  lireListePr,
  lirePrBrute,
  messageDuSite,
  phraseDuRefus,
  prFusionneeDe,
  prOuverteDe,
  versPr,
  type Forge,
  type PrBrute
} from './forge'
import { jetonPour } from './jetons'

// Les appels à l'API du site d'un dépôt. Le jeton est pris ici, pour le site exact du dépôt, et ne
// suit aucune redirection.

const DELAI_MS = 20_000
const PAR_PAGE = 50
const PAGES_MAX = 10

interface Refus {
  message: string
  detail: string | null
}
type Reponse = { acceptee: true; corps: unknown } | ({ acceptee: false } & Refus)

export function messageSansJeton(forge: Forge): string {
  return `Aucun jeton n'est enregistré pour ${new URL(forge.site).host} : ajoutez-le dans les Réglages.`
}

async function appeler(
  forge: Forge,
  action: string,
  methode: 'GET' | 'POST' | 'PUT',
  chemin: string,
  corps?: unknown
): Promise<Reponse> {
  const jeton = jetonPour(forge.site)
  if (jeton === null) return { acceptee: false, message: messageSansJeton(forge), detail: null }
  const adresse = adresseApi(forge, chemin)
  const hote = new URL(forge.site).host
  let statut: number
  let texte: string
  try {
    // `net` prend le proxy et les certificats de Windows : un Gitea interne peut en dépendre.
    const reponse = await net.fetch(adresse, {
      method: methode,
      headers: {
        Authorization: `token ${jeton}`,
        Accept: 'application/json',
        ...(corps === undefined ? {} : { 'Content-Type': 'application/json' })
      },
      body: corps === undefined ? undefined : JSON.stringify(corps),
      redirect: 'error',
      credentials: 'omit',
      cache: 'no-store',
      signal: AbortSignal.timeout(DELAI_MS)
    })
    statut = reponse.status
    texte = await reponse.text()
  } catch (erreur) {
    // Panne de réseau, délai ou redirection : un échec attendu, dit avec le nom du site.
    const motif = erreur instanceof Error ? erreur.message : ''
    const message = /redirect/i.test(motif)
      ? `${hote} renvoie vers une autre adresse, où le jeton n'est pas envoyé : le dépôt a peut-être été renommé.`
      : methode === 'GET'
        ? `${hote} ne répond pas.`
        : `${hote} n'a pas répondu : vérifiez sur le site avant de recommencer.`
    return { acceptee: false, message, detail: null }
  }
  const lu = analyser(texte)
  if (statut >= 200 && statut < 300) return { acceptee: true, corps: lu }
  return {
    acceptee: false,
    message: phraseDuRefus(statut, action, forge),
    // Un site qui répéterait l'en-tête reçu ne doit pas faire afficher le jeton.
    detail: messageDuSite(lu)?.replaceAll(jeton, '…') ?? null
  }
}

function analyser(texte: string): unknown {
  try {
    return JSON.parse(texte)
  } catch {
    // Réponse vide (fusion sur Gitea) ou page d'un intermédiaire : l'appelant juge la forme.
    return null
  }
}

type Lecture<T> = { lue: true; valeur: T } | { lue: false; message: string }

function formeInattendue(forge: Forge): { lue: false; message: string } {
  const hote = new URL(forge.site).host
  return { lue: false, message: `La réponse de ${hote} n'a pas la forme attendue.` }
}

async function lister(
  forge: Forge,
  parametres: Record<string, string>
): Promise<Lecture<PrBrute[]>> {
  const requete = new URLSearchParams(parametres)
  const reponse = await appeler(forge, 'de lire les PR', 'GET', `/pulls?${requete}`)
  if (!reponse.acceptee) return { lue: false, message: reponse.message }
  const liste = lireListePr(reponse.corps)
  return liste === null ? formeInattendue(forge) : { lue: true, valeur: liste }
}

export interface BrancheDePr {
  branche: string
  principale: string
  commit: string
}

/** GitHub filtre par branche ; Gitea, non. */
function filtreGithub(forge: Forge, { branche }: BrancheDePr): Record<string, string> {
  return { head: `${forge.depot.split('/')[0]}:${branche}`, per_page: `${PAR_PAGE}` }
}

async function prOuverteGithub(forge: Forge, b: BrancheDePr): Promise<Lecture<PrBrute | null>> {
  const lecture = await lister(forge, { state: 'open', ...filtreGithub(forge, b) })
  if (!lecture.lue) return lecture
  const trouvee = prOuverteDe(lecture.valeur, forge.depot, b.branche, b.principale)
  if (!trouvee) return { lue: true, valeur: null }
  // La liste ne dit pas si la PR est fusionnable ; la PR elle-même, si.
  const reponse = await appeler(forge, 'de lire la PR', 'GET', `/pulls/${trouvee.number}`)
  if (!reponse.acceptee) return { lue: false, message: reponse.message }
  const pr = lirePrBrute(reponse.corps)
  return pr === null ? formeInattendue(forge) : { lue: true, valeur: pr }
}

async function prOuverteGitea(forge: Forge, b: BrancheDePr): Promise<Lecture<PrBrute | null>> {
  // Une page courte n'est pas forcément la dernière : le site plafonne lui-même leur taille.
  for (let page = 1; page <= PAGES_MAX; page++) {
    const lecture = await lister(forge, {
      state: 'open',
      sort: 'recentupdate',
      limit: `${PAR_PAGE}`,
      page: `${page}`
    })
    if (!lecture.lue) return lecture
    const trouvee = prOuverteDe(lecture.valeur, forge.depot, b.branche, b.principale)
    if (trouvee) return { lue: true, valeur: trouvee }
    if (lecture.valeur.length === 0) return { lue: true, valeur: null }
  }
  return { lue: false, message: 'Trop de PR ouvertes sur ce dépôt pour les lire toutes.' }
}

async function prFusionnee(forge: Forge, b: BrancheDePr): Promise<Lecture<PrBrute | null>> {
  const lecture = await lister(forge, {
    state: 'closed',
    ...(forge.hebergeur === 'github'
      ? filtreGithub(forge, b)
      : { sort: 'recentupdate', limit: `${PAR_PAGE}` })
  })
  return lecture.lue ? { lue: true, valeur: prFusionneeDe(lecture.valeur, b.commit) } : lecture
}

/** La PR ouverte de la branche, sinon celle qui a déjà fusionné son dernier commit. */
export async function lirePr(forge: Forge, branche: BrancheDePr): Promise<LecturePr> {
  let lecture =
    forge.hebergeur === 'github'
      ? await prOuverteGithub(forge, branche)
      : await prOuverteGitea(forge, branche)
  if (lecture.lue && lecture.valeur === null) lecture = await prFusionnee(forge, branche)
  if (!lecture.lue) return lecture
  return { lue: true, pr: lecture.valeur && versPr(lecture.valeur, forge) }
}

export async function creerPr(
  forge: Forge,
  { branche, principale }: BrancheDePr,
  titre: string,
  description: string
): Promise<ResultatDepot> {
  const reponse = await appeler(forge, "d'ouvrir la PR", 'POST', '/pulls', {
    title: titre,
    body: description,
    head: branche,
    base: principale
  })
  if (!reponse.acceptee) {
    return { reussi: false, message: reponse.message, detail: reponse.detail }
  }
  const pr = lirePrBrute(reponse.corps)
  return { reussi: true, message: pr ? `PR n° ${pr.number} ouverte.` : 'PR ouverte.' }
}

/** Fusionne par un commit de fusion. Le site vérifie lui aussi que la PR en est toujours à `commit`. */
export async function fusionnerPr(
  forge: Forge,
  numero: number,
  commit: string
): Promise<ResultatDepot> {
  const chemin = `/pulls/${numero}/merge`
  const reponse =
    forge.hebergeur === 'github'
      ? await appeler(forge, 'de fusionner la PR', 'PUT', chemin, {
          sha: commit,
          merge_method: 'merge'
        })
      : await appeler(forge, 'de fusionner la PR', 'POST', chemin, {
          Do: 'merge',
          head_commit_id: commit,
          // Selon le dépôt, Gitea supprimerait sinon la branche sans que l'écran l'ait dit.
          delete_branch_after_merge: false
        })
  return reponse.acceptee
    ? { reussi: true, message: `PR n° ${numero} fusionnée.` }
    : { reussi: false, message: reponse.message, detail: reponse.detail }
}
