// Règles d'affichage du tableau de bord, sans React : elles se testent seules.

/** « 1 décembre » s'écrit « 1er décembre ». Seul un 1 isolé est concerné, pas 11 ni 21. */
function premierDuMois(date: string): string {
  return date.replace(/(?<!\d)1 /, '1er ')
}

/** Part d'une valeur dans un total, en pour cent ; 0 quand le total est nul. */
export function partDuTotal(valeur: number, total: number): number {
  return total > 0 ? (valeur / total) * 100 : 0
}

/** Le jour local d'une clé « AAAA-MM-JJ », à midi pour rester dans le bon jour quelle que soit
 *  l'heure d'été. */
export function dateDuJour(cle: string): Date {
  const [annee, mois, jour] = cle.split('-').map(Number)
  return new Date(annee, mois - 1, jour, 12)
}

const formatJourCourt = new Intl.DateTimeFormat('fr-FR', { weekday: 'short' })
const formatJourLong = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long'
})

/** « lun. », « mar. »… sous l'axe d'un graphique. */
export function jourCourt(cle: string): string {
  return formatJourCourt.format(dateDuJour(cle))
}

/** « mardi 1 décembre », pour la lecture d'une valeur. */
export function jourLong(cle: string): string {
  return premierDuMois(formatJourLong.format(dateDuJour(cle)))
}
