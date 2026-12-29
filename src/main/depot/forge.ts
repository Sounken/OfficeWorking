import { z } from 'zod'
import type { HebergementDepot, PrDuDepot } from '@shared/contrat'
import { hebergeurDe } from '../changements/liens'

// Le site d'un dépôt (GitHub ou Gitea) et son API : adresses, lecture des réponses, phrases des
// refus. Fonctions pures ; les appels sont dans `forge-acces.ts`.

export interface Forge extends Omit<HebergementDepot, 'jeton'> {
  /** Page du dépôt, sans barre finale. */
  web: string
  /** Racine de l'API, sans barre finale. */
  api: string
}

const SITE_GITHUB = 'https://github.com'
const API_GITHUB = 'https://api.github.com'

/** Le site d'après l'adresse web du dépôt (`liens.ts`) ; `null` si elle n'est pas de la forme
 *  « …/propriétaire/dépôt ». */
export function forgeDe(adresseWeb: string): Forge | null {
  const url = new URL(adresseWeb)
  const segments = url.pathname.split('/').filter(Boolean)
  const nom = segments.slice(-2)
  if (nom.length !== 2 || !nom.every((s) => /^[\w.-]+$/.test(s))) return null
  const hebergeur = hebergeurDe(adresseWeb)
  const site = url.origin
  const web = `${site}/${segments.join('/')}`
  const depot = nom.join('/')
  if (hebergeur === 'github') {
    return segments.length === 2 && site === SITE_GITHUB
      ? { hebergeur, site, depot, web, api: API_GITHUB }
      : null
  }
  // Un Gitea peut vivre sous un chemin : `https://hote/git/propriétaire/dépôt`.
  const racine = [site, ...segments.slice(0, -2)].join('/')
  return { hebergeur, site, depot, web, api: `${racine}/api/v1` }
}

/** L'adresse d'un appel sur le dépôt. Le jeton du site part avec : l'adresse ne peut pas mener
 *  ailleurs que chez lui (GitHub a son API sur un hôte à part, écrit ici et nulle part ailleurs). */
export function adresseApi(forge: Forge, chemin: string): string {
  const adresse = new URL(`${forge.api}/repos/${forge.depot}${chemin}`)
  const attendu = forge.site === SITE_GITHUB ? API_GITHUB : forge.site
  if (adresse.origin !== attendu) {
    throw new Error("L'adresse de l'API ne correspond pas au site du dépôt : appel refusé.")
  }
  return adresse.href
}

/** Une PR, dans la forme commune aux deux API. */
const schemaPr = z.object({
  number: z.number().int().positive(),
  title: z.string(),
  state: z.string(),
  draft: z.boolean().nullish(),
  merged: z.boolean().nullish(),
  merged_at: z.string().nullish(),
  mergeable: z.boolean().nullish(),
  /** GitHub seulement. */
  mergeable_state: z.string().nullish(),
  head: z.object({
    ref: z.string(),
    sha: z.string(),
    repo: z.object({ full_name: z.string() }).nullish()
  }),
  base: z.object({ ref: z.string() })
})
export type PrBrute = z.infer<typeof schemaPr>

/** `null` : la réponse n'a pas la forme attendue. */
export function lirePrBrute(corps: unknown): PrBrute | null {
  return schemaPr.safeParse(corps).data ?? null
}
export function lireListePr(corps: unknown): PrBrute[] | null {
  return z.array(schemaPr).safeParse(corps).data ?? null
}

/** La PR ouverte de la branche, de préférence vers la branche principale. Une branche du même nom
 *  dans une copie (fork) du dépôt n'est pas la nôtre. */
export function prOuverteDe(
  liste: readonly PrBrute[],
  depot: string,
  branche: string,
  principale: string
): PrBrute | null {
  const siennes = liste.filter(
    (pr) =>
      pr.state === 'open' &&
      pr.head.ref === branche &&
      pr.head.repo?.full_name.toLowerCase() === depot.toLowerCase()
  )
  return siennes.find((pr) => pr.base.ref === principale) ?? siennes[0] ?? null
}

/** La PR qui a fusionné ce commit. Le nom de la branche n'y sert pas : Gitea le remplace quand la
 *  branche a été supprimée après la fusion. */
export function prFusionneeDe(liste: readonly PrBrute[], commit: string): PrBrute | null {
  return liste.find((pr) => estFusionnee(pr) && pr.head.sha === commit) ?? null
}

function estFusionnee(pr: PrBrute): boolean {
  // La liste de GitHub ne porte que `merged_at`.
  return pr.merged === true || Boolean(pr.merged_at)
}

const REFUS_GITHUB: Record<string, string> = {
  dirty: 'La branche est en conflit avec celle qui la reçoit.',
  blocked: 'Il manque une relecture ou un contrôle exigé par le dépôt.',
  behind: 'La branche est en retard sur celle qui la reçoit.'
}

function fusionnableDe(
  pr: PrBrute,
  hebergeur: Forge['hebergeur']
): Pick<PrDuDepot, 'fusionnable' | 'raison'> {
  if (pr.draft || pr.mergeable_state === 'draft') {
    return { fusionnable: 'non', raison: 'La PR est encore un brouillon.' }
  }
  if (hebergeur === 'gitea') {
    // Gitea répond « non » aussi pendant son contrôle : la phrase le dit, l'écran relit.
    return pr.mergeable
      ? { fusionnable: 'oui', raison: null }
      : {
          fusionnable: 'non',
          raison: 'Conflit avec la branche qui la reçoit, ou contrôle encore en cours sur Gitea.'
        }
  }
  const refus = REFUS_GITHUB[pr.mergeable_state ?? '']
  if (refus) return { fusionnable: 'non', raison: refus }
  if (pr.mergeable === true) return { fusionnable: 'oui', raison: null }
  if (pr.mergeable === false) return { fusionnable: 'non', raison: REFUS_GITHUB.dirty }
  return { fusionnable: 'inconnu', raison: null }
}

/** La PR telle que l'interface la montre. Son adresse est construite ici : celle que renvoie le site
 *  n'est pas reprise. */
export function versPr(pr: PrBrute, forge: Forge): PrDuDepot {
  const commun = {
    numero: pr.number,
    titre: pr.title,
    adresse: `${forge.web}/${forge.hebergeur === 'github' ? 'pull' : 'pulls'}/${pr.number}`,
    vers: pr.base.ref,
    commit: pr.head.sha
  }
  return estFusionnee(pr)
    ? { ...commun, etat: 'fusionnee', fusionnable: 'non', raison: null }
    : { ...commun, etat: 'ouverte', ...fusionnableDe(pr, forge.hebergeur) }
}

const schemaRefus = z.object({
  message: z.string().optional(),
  errors: z
    .array(z.union([z.string(), z.object({ message: z.string().optional() })]))
    .nullish()
    .catch(null)
})

/** Ce que le site dit de son refus, tel quel ; `null` s'il ne dit rien de lisible. */
export function messageDuSite(corps: unknown): string | null {
  const lu = schemaRefus.safeParse(corps).data
  if (!lu) return null
  const precisions = (lu.errors ?? []).map((e) => (typeof e === 'string' ? e : e.message))
  return [lu.message, ...precisions].filter(Boolean).join('\n').slice(0, 1_000) || null
}

/** `action` complète la phrase, préposition comprise : « d'ouvrir la PR ». */
export function phraseDuRefus(statut: number, action: string, forge: Forge): string {
  const hote = new URL(forge.site).host
  switch (statut) {
    case 401:
      return `${hote} refuse le jeton enregistré : saisissez-en un nouveau dans les Réglages.`
    case 403:
      return `Le jeton enregistré pour ${hote} n'a pas le droit ${action}.`
    case 404:
      return `Le dépôt ${forge.depot} est introuvable sur ${hote}, ou le jeton n'y a pas accès.`
    case 409:
      return `${hote} refuse ${action} : la branche a changé ou est en conflit.`
    default:
      return `${hote} refuse ${action} (réponse ${statut}).`
  }
}
