/** Une limite se signale avant d'être atteinte : en ambre aux trois quarts, en rouge près du
 *  bout. En dessous, la jauge garde la couleur des aplats. */
const SEUIL_ATTENTION = 75
const SEUIL_DANGER = 90

export type TonQuota = 'normal' | 'attention' | 'danger'

export function tonQuota(pourcentage: number): TonQuota {
  if (pourcentage >= SEUIL_DANGER) return 'danger'
  if (pourcentage >= SEUIL_ATTENTION) return 'attention'
  return 'normal'
}
