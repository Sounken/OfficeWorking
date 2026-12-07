import { useEffect, useState } from 'react'

const MINUTE = 60_000
const HEURE = 60 * MINUTE
const JOUR = 24 * HEURE

const formatHeure = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' })
const formatJour = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' })
const formatJourAnnee = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric'
})
const formatComplet = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'full', timeStyle: 'short' })

function debutDuJour(instant: number): number {
  const date = new Date(instant)
  date.setHours(0, 0, 0, 0)
  return date.getTime()
}

/** Heure d'un message : « 14:32 », précédée du jour s'il n'est pas d'aujourd'hui. */
export function horodatage(iso: string, maintenant: number): string {
  const instant = Date.parse(iso)
  const heure = formatHeure.format(instant)
  const ecartJours = Math.round((debutDuJour(maintenant) - debutDuJour(instant)) / JOUR)
  if (ecartJours <= 0) return heure
  if (ecartJours === 1) return `hier, ${heure}`
  return `${formatJour.format(instant)}, ${heure}`
}

/** Date et heure en toutes lettres, pour l'infobulle d'un horodatage. */
export function dateComplete(iso: string): string {
  return formatComplet.format(Date.parse(iso))
}

/** Ancienneté courte : « à l'instant », « il y a 5 min », « hier », « 12 nov. ». */
export function dateRelative(iso: string, maintenant: number): string {
  const instant = Date.parse(iso)
  const ecart = maintenant - instant
  if (ecart < MINUTE) return "à l'instant"
  if (ecart < HEURE) return `il y a ${Math.floor(ecart / MINUTE)} min`
  const ecartJours = Math.round((debutDuJour(maintenant) - debutDuJour(instant)) / JOUR)
  if (ecartJours <= 0) return `il y a ${Math.floor(ecart / HEURE)} h`
  if (ecartJours === 1) return 'hier'
  if (ecartJours < 7) return `il y a ${ecartJours} j`
  const memeAnnee = new Date(instant).getFullYear() === new Date(maintenant).getFullYear()
  return (memeAnnee ? formatJour : formatJourAnnee).format(instant)
}

/** Moment à venir : « à 18:30 », « demain à 18:30 », « le 12 déc. à 18:30 ». */
export function echeance(iso: string, maintenant: number): string {
  const instant = Date.parse(iso)
  const heure = formatHeure.format(instant)
  const ecartJours = Math.round((debutDuJour(instant) - debutDuJour(maintenant)) / JOUR)
  if (ecartJours <= 0) return `à ${heure}`
  if (ecartJours === 1) return `demain à ${heure}`
  return `le ${formatJour.format(instant)} à ${heure}`
}

/** L'heure courante, rafraîchie chaque minute, pour les dates relatives. */
export function useMaintenant(): number {
  const [maintenant, setMaintenant] = useState(() => Date.now())
  useEffect(() => {
    const minuterie = setInterval(() => setMaintenant(Date.now()), MINUTE)
    return () => clearInterval(minuterie)
  }, [])
  return maintenant
}
