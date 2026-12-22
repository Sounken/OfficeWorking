import type { ContributionsJour } from '@shared/contrat'
import { formaterCout } from '@renderer/lib/format'
import { dateDuJour } from './mise-en-forme'

// Mise en page du calendrier de contributions, sans React : elle se teste seule. Le moteur
// donne les jours et leur niveau ; ici, on les range en semaines et on les nomme.

/** Les jours rangés en semaines, du lundi au dimanche ; la dernière s'arrête à aujourd'hui.
 *  Le moteur fait partir le premier jour d'un lundi. */
export function enSemaines<T>(jours: readonly T[]): T[][] {
  const semaines: T[][] = []
  for (let rang = 0; rang < jours.length; rang += 7) semaines.push(jours.slice(rang, rang + 7))
  return semaines
}

const formatMois = new Intl.DateTimeFormat('fr-FR', { month: 'short' })

/** Le nom du mois au-dessus de la première semaine qui commence dans ce mois. La première
 *  colonne n'est nommée que si le mois suivant ne commence pas juste après : deux noms
 *  collés se chevaucheraient. */
export function etiquettesDesMois(
  premiersJours: readonly string[]
): { colonne: number; libelle: string }[] {
  const etiquettes: { colonne: number; libelle: string }[] = []
  premiersJours.forEach((jour, colonne) => {
    const mois = jour.slice(0, 7)
    if (colonne > 0 && mois === premiersJours[colonne - 1].slice(0, 7)) return
    etiquettes.push({ colonne, libelle: formatMois.format(dateDuJour(jour)) })
  })
  if (etiquettes.length > 1 && etiquettes[1].colonne - etiquettes[0].colonne < 3) {
    etiquettes.shift()
  }
  return etiquettes
}

const formatDateLongue = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric'
})

/** « vendredi 18 décembre 2026 », « mardi 1er décembre 2026 ». */
export function dateEnToutesLettres(cle: string): string {
  return formatDateLongue.format(dateDuJour(cle)).replace(/(?<!\d)1 /, '1er ')
}

/** Le détail d'un jour : « 3 commits · 5 tours d’agents · 1,20 $ », ou « Aucune
 *  contribution ». La dépense ne s'écrit que si des tours l'ont produite. */
export function detailDuJour(jour: ContributionsJour, separateur = ' · '): string {
  const parties: string[] = []
  if (jour.commits > 0) parties.push(`${jour.commits} ${jour.commits > 1 ? 'commits' : 'commit'}`)
  if (jour.tours > 0) {
    parties.push(`${jour.tours} ${jour.tours > 1 ? 'tours d’agents' : 'tour d’agent'}`)
  }
  if (jour.tours > 0 && jour.coutUsd > 0) parties.push(formaterCout(jour.coutUsd))
  return parties.length > 0 ? parties.join(separateur) : 'Aucune contribution'
}

/** Ce que le lecteur d'écran annonce pour une case. */
export function libelleDeCase(jour: ContributionsJour): string {
  return `${dateEnToutesLettres(jour.jour)} : ${detailDuJour(jour, ', ').toLowerCase()}`
}

const formatNombre = new Intl.NumberFormat('fr-FR')

/** « 1 234 contributions sur les 12 derniers mois ». */
export function totalDesContributions(total: number): string {
  const nom = total > 1 ? 'contributions' : 'contribution'
  return `${formatNombre.format(total)} ${nom} sur les 12 derniers mois`
}

/** La case visée par une touche de déplacement : haut et bas changent de jour, gauche et
 *  droite de semaine. `null` pour une autre touche ou hors du calendrier. */
export function caseVisee(touche: string, rang: number, nombre: number): number | null {
  const pas: Record<string, number> = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 }
  if (touche === 'Home') return 0
  if (touche === 'End') return nombre - 1
  const deplacement = pas[touche]
  if (deplacement === undefined) return null
  const cible = rang + deplacement
  return cible >= 0 && cible < nombre ? cible : null
}
