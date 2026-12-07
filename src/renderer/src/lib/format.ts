const formatDollars = new Intl.NumberFormat('fr-FR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
})

/** Coût d'un tour : « 0,42 $ », « < 0,01 $ » pour un tour presque gratuit. */
export function formaterCout(usd: number): string {
  if (usd > 0 && usd < 0.01) return '< 0,01 $'
  return `${formatDollars.format(usd)} $`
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
