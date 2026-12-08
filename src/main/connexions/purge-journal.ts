import type { LectureBase } from '@shared/contrat'

// Règle de purge du journal des lectures de bases, sans Electron : testable seule. Le journal
// garde des requêtes écrites par les agents : il ne doit pas grandir sans limite.

export const JOURNAL_JOURS_GARDES = 30
export const JOURNAL_ENTREES_MAX = 1000

const MS_PAR_JOUR = 24 * 60 * 60 * 1000

/** Les lectures à garder, dans l'ordre reçu (les plus anciennes d'abord, comme le fichier) : celles
 *  de moins de 30 jours, puis au plus les 1 000 dernières. Une lecture d'exactement 30 jours est
 *  gardée. Une date illisible n'est pas jugée sur l'âge : seul le plafond peut l'écarter. */
export function purgerJournal(lectures: readonly LectureBase[], maintenant: Date): LectureBase[] {
  const limite = maintenant.getTime() - JOURNAL_JOURS_GARDES * MS_PAR_JOUR
  const recentes = lectures.filter((lecture) => !(new Date(lecture.date).getTime() < limite))
  return recentes.slice(-JOURNAL_ENTREES_MAX)
}
