// Règle de purge des journaux de ce que font les agents (lectures de bases, commandes sur un
// serveur), sans Electron : testable seule. Ils gardent des textes écrits par les agents : ils ne
// doivent pas grandir sans limite.

export const JOURNAL_JOURS_GARDES = 30
export const JOURNAL_ENTREES_MAX = 1000

const MS_PAR_JOUR = 24 * 60 * 60 * 1000

/** Les entrées à garder, dans l'ordre reçu (les plus anciennes d'abord, comme le fichier) : celles
 *  de moins de 30 jours, puis au plus les 1 000 dernières. Une entrée d'exactement 30 jours est
 *  gardée. Une date illisible n'est pas jugée sur l'âge : seul le plafond peut l'écarter. */
export function purgerJournal<T extends { date: string }>(
  entrees: readonly T[],
  maintenant: Date
): T[] {
  const limite = maintenant.getTime() - JOURNAL_JOURS_GARDES * MS_PAR_JOUR
  const recentes = entrees.filter((entree) => !(new Date(entree.date).getTime() < limite))
  return recentes.slice(-JOURNAL_ENTREES_MAX)
}
