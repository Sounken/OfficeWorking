import { execFile } from 'child_process'
import { promisify } from 'util'
import type { Projet } from '@shared/contrat'
import { environnementGit } from '../missions/fichiers-touches-acces'
import { lireCommits, type CommitDate } from './calendrier'

// Lit l'historique Git des projets pour le calendrier de contributions. Lecture seule : aucun
// verrou optionnel, aucun réseau, rien de ce que le dépôt configure n'est exécuté (`log` sans
// diff ne lance ni filtre ni textconv ; moniteur et vérification de signature sont coupés).

const executer = promisify(execFile)
const DELAI_GIT_MS = 15_000

/** Commits de toutes les branches locales du dossier depuis `depuis`, avec leur date d'auteur. */
async function commitsDuDossier(dossier: string, depuis: Date): Promise<CommitDate[]> {
  const { stdout } = await executer(
    'git',
    [
      '-C',
      dossier,
      '-c',
      'core.fsmonitor=',
      '-c',
      'log.showSignature=false',
      'log',
      '--branches',
      `--since=${depuis.toISOString()}`,
      '--format=%H %at',
      '--no-color'
    ],
    {
      encoding: 'utf8',
      maxBuffer: 32 * 1024 * 1024,
      timeout: DELAI_GIT_MS,
      windowsHide: true,
      env: environnementGit()
    }
  )
  return lireCommits(stdout)
}

/** Les commits de chaque projet, doublons compris (ils se retirent au calcul), et les projets
 *  dont l'historique n'a pas pu être lu : hors Git, dossier absent, Git en échec. Jamais
 *  d'exception : un projet en échec n'empêche pas les autres d'être comptés. */
export async function commitsDesProjets(
  projets: readonly Projet[],
  depuis: Date
): Promise<{ commits: CommitDate[]; projetsIgnores: string[] }> {
  const lectures = await Promise.all(
    projets.map(async (projet) => {
      try {
        return { projet, commits: await commitsDuDossier(projet.chemin, depuis) }
      } catch (erreur) {
        console.error(`Calendrier : historique de ${projet.nom} non lu`, erreur)
        return { projet, commits: null }
      }
    })
  )
  return {
    commits: lectures.flatMap((lecture) => lecture.commits ?? []),
    projetsIgnores: lectures.filter((l) => l.commits === null).map((l) => l.projet.nom)
  }
}
