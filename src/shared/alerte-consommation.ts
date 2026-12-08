import { CLE_QUOTA_CINQ_HEURES, type Quota } from './contrat'

// Règles de l'alerte de consommation, partagées : le moteur s'en sert pour notifier au moment où
// le seuil est franchi, l'interface pour afficher l'alerte tant qu'il est dépassé.

export const SEUIL_ALERTE_MIN = 10
export const SEUIL_ALERTE_MAX = 100
export const SEUIL_ALERTE_PAR_DEFAUT = 80

export function seuilAlerteValide(seuil: number): boolean {
  return Number.isInteger(seuil) && seuil >= SEUIL_ALERTE_MIN && seuil <= SEUIL_ALERTE_MAX
}

/** La part utilisée de la limite des 5 heures, ou `null` si Claude Code ne l'a pas communiquée. */
export function partCinqHeures(quotas: readonly Quota[]): number | null {
  return quotas.find((quota) => quota.cle === CLE_QUOTA_CINQ_HEURES)?.pourcentage ?? null
}

/** Le seuil est atteint : l'alerte s'affiche tant que c'est vrai. Désactivée, ou sans mesure, jamais. */
export function seuilAtteint(part: number | null, active: boolean, seuil: number): boolean {
  return active && part !== null && part >= seuil
}

/** Le seuil vient d'être franchi : la part était en dessous (ou inconnue, ou la fenêtre vient de
 *  se remettre à zéro) et ne l'est plus. Une part qui reste au-dessus ne prévient pas deux fois. */
export function seuilFranchi(
  avant: number | null,
  apres: number | null,
  active: boolean,
  seuil: number
): boolean {
  return seuilAtteint(apres, active, seuil) && !seuilAtteint(avant, active, seuil)
}
