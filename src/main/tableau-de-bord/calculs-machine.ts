import type { CpuInfo } from 'os'

// Fichier sans Electron : les calculs se testent seuls.

/** Temps cumulés de tous les cœurs depuis le démarrage du poste, en millisecondes. */
export interface ReleveProcesseur {
  actif: number
  total: number
}

const POURCENTAGE_MAXIMUM = 100
/** Go au sens de Windows (Explorateur, Gestionnaire des tâches) : 1024³ octets. */
const OCTETS_PAR_GO = 1024 ** 3

export function releverProcesseur(coeurs: CpuInfo[]): ReleveProcesseur {
  let actif = 0
  let total = 0
  for (const { times } of coeurs) {
    const tempsDuCoeur = times.user + times.nice + times.sys + times.irq + times.idle
    total += tempsDuCoeur
    actif += tempsDuCoeur - times.idle
  }
  return { actif, total }
}

/** Charge du processeur entre deux relevés. `os.cpus()` ne donne que des temps cumulés : la
 *  charge n'existe qu'entre deux instants. Rend `null` quand aucun temps ne s'est écoulé entre
 *  les relevés, la charge n'étant alors pas mesurable. */
export function pourcentageProcesseur(
  avant: ReleveProcesseur,
  apres: ReleveProcesseur
): number | null {
  const ecoule = apres.total - avant.total
  if (ecoule <= 0) return null
  const part = (apres.actif - avant.actif) / ecoule
  return Math.min(Math.max(part, 0), 1) * POURCENTAGE_MAXIMUM
}

export function pourcentageMemoire(libreOctets: number, totaleOctets: number): number {
  if (totaleOctets <= 0) return 0
  return ((totaleOctets - libreOctets) / totaleOctets) * POURCENTAGE_MAXIMUM
}

export function enGo(octets: number): number {
  return octets / OCTETS_PAR_GO
}

/** Espace libre pour l'utilisateur : `bavail` (blocs accessibles sans droits
 *  d'administrateur), pas `bfree`. */
export function disqueLibreOctets(disque: { bavail: number; bsize: number }): number {
  return disque.bavail * disque.bsize
}
