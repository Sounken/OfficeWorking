const formatDollars = new Intl.NumberFormat('fr-FR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
})

/** Montant seul, sans unité : « 0,42 ». Pour une valeur forte dont l'unité s'écrit à côté. */
export function formaterMontant(usd: number): string {
  return formatDollars.format(usd)
}

/** Coût d'un tour : « 0,42 $ », « < 0,01 $ » pour un tour presque gratuit. */
export function formaterCout(usd: number): string {
  if (usd > 0 && usd < 0.01) return '< 0,01 $'
  return `${formaterMontant(usd)} $`
}

const formatGo = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 })

/** Capacité en gigaoctets : « 16 Go ». */
export function formaterGo(go: number): string {
  return `${formatGo.format(go)} Go`
}

const formatCompact = new Intl.NumberFormat('fr-FR', {
  notation: 'compact',
  maximumFractionDigits: 1
})

/** Volume de jetons sans unité : « 840 », « 12,4 k », « 3,1 M ». Pour une colonne ou une valeur
 *  forte dont l'unité s'écrit ailleurs. */
export function formaterNombreJetons(jetons: number): string {
  return formatCompact.format(jetons)
}

/** Volume de jetons : « 840 jetons », « 12,4 k jetons », « 3,1 M jetons ». */
export function formaterJetons(jetons: number): string {
  return `${formaterNombreJetons(jetons)} jetons`
}

const formatPourcentage = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 })

/** Part d'une limite : « 47 % ». Une part entamée ne s'affiche jamais « 0 % ». */
export function formaterPourcentage(pourcentage: number): string {
  if (pourcentage > 0 && pourcentage < 1) return '< 1 %'
  return `${formatPourcentage.format(pourcentage)} %`
}

/** « 1 action », « 3 actions ». */
export function compter(nombre: number, singulier: string, pluriel: string): string {
  return `${nombre} ${nombre > 1 ? pluriel : singulier}`
}

const formatTaille = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 })

/** Taille d'un fichier : « 840 o », « 12 Ko », « 3,4 Mo ». */
export function formaterTaille(octets: number): string {
  if (octets < 1024) return `${octets} o`
  if (octets < 1024 * 1024) return `${formatTaille.format(octets / 1024)} Ko`
  return `${formatTaille.format(octets / (1024 * 1024))} Mo`
}
