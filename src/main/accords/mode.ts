import type { ModeAccord } from '@shared/contrat'

/** D'où vient la mise à accord d'une action : des règles de l'application, ou d'un garde-fou du
 *  poste (réglages et hooks de Claude Code). */
export type OrigineAccord = 'application' | 'poste'

/** `demander` : l'utilisateur répond ; `partir` : l'action part sans question ; `refuser` :
 *  elle est refusée sans question. */
export type SuiteAccord = 'demander' | 'partir' | 'refuser'

/** Qui a soumis l'action à accord. Le poste, dès qu'une de ses règles « demander » s'applique,
 *  ou que Claude Code donne une raison qui n'est pas celle de la garde de l'application : une
 *  action sensible que le poste soumet lui aussi à accord reste une affaire du poste.
 *  `raison` : celle que donne Claude Code ; `raisonDeLApplication` : celle que la garde de
 *  l'application a donnée pour cette action, si elle en a donné une. */
export function origineDeLaDemande(
  raison: string | undefined,
  raisonDeLApplication: string | undefined,
  regleDuPosteAppliquee: boolean
): OrigineAccord {
  if (regleDuPosteAppliquee) return 'poste'
  return raison === undefined || raison === raisonDeLApplication ? 'application' : 'poste'
}

/** Ce que devient une action soumise à accord. En mode automatique, rien n'attend
 *  l'utilisateur : ce que l'application aurait demandé part ; ce qu'un garde-fou du poste a
 *  soumis à accord est refusé, car l'application ne lève pas une règle qu'elle n'a pas posée. */
export function suiteSelonLeMode(mode: ModeAccord, origine: OrigineAccord): SuiteAccord {
  if (mode !== 'automatique') return 'demander'
  return origine === 'poste' ? 'refuser' : 'partir'
}
