import type { Quota } from '@shared/contrat'

// Fichier sans Electron : l'analyse se teste seule.
//
// Le SDK transmet `rate_limit_info` sans en garantir la forme : `unifiedWindows` n'est pas
// dans ses types, et chaque champ peut manquer selon l'abonnement ou la version de Claude
// Code. Tout est donc lu comme `unknown`, et ce qui n'a pas la forme attendue est ignoré :
// une jauge en moins vaut mieux qu'une jauge fausse ou un tour interrompu.

/** Un quota mémorisé, repéré par la clé de sa fenêtre (`five_hour`, `seven_day`…) pour
 *  qu'un relevé plus récent de la même fenêtre remplace l'ancien. */
export interface QuotaConnu extends Quota {
  cle: string
}

const POURCENTAGE_MAXIMUM = 100
const MILLISECONDES_PAR_SECONDE = 1000

/** Clés dont le libellé ne se déduit pas de la règle générale. */
const LIBELLES_CONNUS = new Map([
  ['five_hour', '5 heures'],
  ['seven_day', '7 jours'],
  ['seven_day_overage_included', '7 jours (dépassement compris)'],
  ['overage', 'Dépassement']
])

/** Durées de fenêtre qu'une clé peut préfixer : `seven_day_opus` → « 7 jours (Opus) ». */
const DUREES_CONNUES = [
  ['five_hour', '5 heures'],
  ['seven_day', '7 jours']
] as const

function estObjet(valeur: unknown): valeur is Record<string, unknown> {
  return typeof valeur === 'object' && valeur !== null && !Array.isArray(valeur)
}

function enClair(cle: string): string {
  const mots = cle.replaceAll('_', ' ').trim()
  return mots.charAt(0).toUpperCase() + mots.slice(1)
}

/** Libellé lisible d'une clé de fenêtre, y compris pour une clé que le SDK ajouterait. */
export function libelleFenetre(cle: string): string {
  const connu = LIBELLES_CONNUS.get(cle)
  if (connu !== undefined) return connu
  for (const [prefixe, duree] of DUREES_CONNUES) {
    if (cle.startsWith(`${prefixe}_`)) return `${duree} (${enClair(cle.slice(prefixe.length + 1))})`
  }
  return enClair(cle)
}

/** `utilization` est une part entre 0 et 1. Au-delà de la limite elle peut dépasser 1 : la
 *  jauge s'arrête alors à 100 %. Une valeur négative ou non numérique est écartée. */
function lirePourcentage(part: unknown): number | null {
  if (typeof part !== 'number' || !Number.isFinite(part) || part < 0) return null
  return Math.min(part * POURCENTAGE_MAXIMUM, POURCENTAGE_MAXIMUM)
}

/** `resetsAt` compte des secondes depuis 1970 ; rend la date ISO, ou `null` si elle manque ou
 *  ne forme pas une date. */
function lireRemiseAZero(secondes: unknown): string | null {
  if (typeof secondes !== 'number' || !Number.isFinite(secondes) || secondes <= 0) return null
  const date = new Date(secondes * MILLISECONDES_PAR_SECONDE)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

function lireFenetre(cle: string, fenetre: unknown): QuotaConnu | null {
  if (cle.trim() === '' || !estObjet(fenetre)) return null
  const pourcentage = lirePourcentage(fenetre.utilization)
  if (pourcentage === null) return null
  return {
    cle,
    libelle: libelleFenetre(cle),
    pourcentage,
    remiseAZero: lireRemiseAZero(fenetre.resetsAt)
  }
}

/** Les quotas que décrit un `rate_limit_info` : une entrée par fenêtre de `unifiedWindows`
 *  quand il est là, sinon celle de premier niveau (`rateLimitType`, `utilization`,
 *  `resetsAt`) quand elle est complète. */
export function analyserQuotas(info: unknown): QuotaConnu[] {
  if (!estObjet(info)) return []

  if (estObjet(info.unifiedWindows)) {
    const fenetres = Object.entries(info.unifiedWindows)
      .map(([cle, fenetre]) => lireFenetre(cle, fenetre))
      .filter((quota) => quota !== null)
    if (fenetres.length > 0) return fenetres
  }

  if (typeof info.rateLimitType !== 'string') return []
  const quota = lireFenetre(info.rateLimitType, info)
  return quota === null ? [] : [quota]
}

/** Les quotas connus mis à jour par un nouveau relevé : une fenêtre relevée remplace la même
 *  fenêtre, les autres restent telles qu'on les connaissait. */
export function fusionnerQuotas(connus: QuotaConnu[], releves: QuotaConnu[]): QuotaConnu[] {
  const parCle = new Map(connus.map((quota) => [quota.cle, quota]))
  for (const quota of releves) parCle.set(quota.cle, quota)
  return [...parCle.values()]
}

/** Ce que l'interface affiche : un quota dont la remise à zéro est passée ne dit plus rien de
 *  l'état présent, il disparaît jusqu'au prochain relevé. */
export function quotasEnVigueur(connus: QuotaConnu[], maintenant: Date): Quota[] {
  return connus
    .filter(
      ({ remiseAZero }) =>
        remiseAZero === null || new Date(remiseAZero).getTime() > maintenant.getTime()
    )
    .map(({ libelle, pourcentage, remiseAZero }) => ({ libelle, pourcentage, remiseAZero }))
}

function estQuotaConnu(valeur: unknown): valeur is QuotaConnu {
  return (
    estObjet(valeur) &&
    typeof valeur.cle === 'string' &&
    typeof valeur.libelle === 'string' &&
    typeof valeur.pourcentage === 'number' &&
    (valeur.remiseAZero === null || typeof valeur.remiseAZero === 'string')
  )
}

/** Relit le contenu de `quotas.json` : un fichier d'une version antérieure ou retouché à la
 *  main ne doit pas faire afficher une jauge mal formée. */
export function quotasEnregistres(contenu: unknown): QuotaConnu[] {
  return Array.isArray(contenu) ? contenu.filter(estQuotaConnu) : []
}
