// Heures de la journée au format HH:MM, converties en minutes depuis minuit pour les calculs.

const FORMAT_HEURE = /^([01]\d|2[0-3]):([0-5]\d)$/
const MINUTES_PAR_HEURE = 60

export function lireHeure(texte) {
  const trouve = typeof texte === 'string' ? FORMAT_HEURE.exec(texte) : null
  if (!trouve) throw new RangeError(`Heure illisible : « ${texte} » (attendu HH:MM).`)
  return Number(trouve[1]) * MINUTES_PAR_HEURE + Number(trouve[2])
}

export function ecrireHeure(minutes) {
  const heures = String(Math.floor(minutes / MINUTES_PAR_HEURE)).padStart(2, '0')
  return `${heures}:${String(minutes % MINUTES_PAR_HEURE).padStart(2, '0')}`
}
