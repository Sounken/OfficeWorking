import type { ModeAccord } from '@shared/contrat'

/** D'où vient la mise à accord d'une action : des règles de l'application, ou d'un garde-fou du
 *  poste (réglages et hooks de Claude Code). */
export type OrigineAccord = 'application' | 'poste'

/** `demander` : l'utilisateur répond ; `partir` : l'action part sans question ; `refuser` :
 *  elle est refusée sans question. */
export type SuiteAccord = 'demander' | 'partir' | 'refuser'

/** Ce que devient une action soumise à accord. En mode automatique, rien n'attend
 *  l'utilisateur : ce que l'application aurait demandé part ; ce qu'un garde-fou du poste a
 *  soumis à accord est refusé, car l'application ne lève pas une règle qu'elle n'a pas posée. */
export function suiteSelonLeMode(mode: ModeAccord, origine: OrigineAccord): SuiteAccord {
  if (mode !== 'automatique') return 'demander'
  return origine === 'poste' ? 'refuser' : 'partir'
}
