import type { ModeAccord, MotifAccord } from '@shared/contrat'

/** `demander` : l'utilisateur répond ; `partir` : l'action part sans question. */
export type SuiteAccord = 'demander' | 'partir'

/** Ce que devient une action soumise à accord. En mode automatique, comme le mode auto de
 *  Claude Code, rien n'attend l'utilisateur, que la demande vienne de l'application ou d'une
 *  règle du poste. Ce qui doit rester interdit est refusé avant, sans passer par ici : le
 *  dossier de données de l'application, l'écriture par l'outil de base, les hooks du poste.
 *  Seule exception : une commande sur un serveur attend toujours l'utilisateur. */
export function suiteSelonLeMode(mode: ModeAccord, motif: MotifAccord): SuiteAccord {
  if (motif === 'serveur') return 'demander'
  return mode === 'automatique' ? 'partir' : 'demander'
}
