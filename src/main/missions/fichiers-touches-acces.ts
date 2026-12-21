import { execFile } from 'child_process'
import { promisify } from 'util'
import {
  type CopieDeTravail,
  OPTIONS_STAT,
  choisirCible,
  indicationDeLaConsigne,
  lireCopiesDeTravail,
  mettreEnForme,
  nomsDesFiltres,
  reglagesNeutres
} from './fichiers-touches'

// Lance Git pour le résumé des fichiers touchés par une mission (`fichiers-touches.ts`). Lecture
// seule : aucun verrou optionnel, aucune récupération réseau, rien de ce que le dépôt configure
// n'est exécuté.

const executer = promisify(execFile)
const DELAI_GIT_MS = 15_000

/** Environnement de Git : sans diff externe hérité, sans écriture d'index, sans téléchargement
 *  paresseux d'un clone partiel. */
export function environnementGit(): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env, GIT_OPTIONAL_LOCKS: '0', GIT_NO_LAZY_FETCH: '1' }
  delete env.GIT_EXTERNAL_DIFF
  delete env.GIT_DIFF_OPTS
  delete env.GIT_CONFIG_PARAMETERS
  delete env.GIT_CONFIG_COUNT
  return env
}

/** Chaque appel neutralise au moins le moniteur et le diff externe ; les filtres nommés en plus. */
export async function git(
  dossier: string,
  args: readonly string[],
  filtres: readonly string[] = []
): Promise<string> {
  const { stdout } = await executer('git', ['-C', dossier, ...reglagesNeutres(filtres), ...args], {
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
    timeout: DELAI_GIT_MS,
    windowsHide: true,
    env: environnementGit()
  })
  return stdout
}

/** `git config` ne lance rien : il sert à nommer les filtres à neutraliser. Aucun filtre : Git
 *  sort en code 1, c'est une liste vide. */
export async function filtresDu(dossier: string): Promise<string[]> {
  try {
    return nomsDesFiltres(
      await git(dossier, ['config', '--name-only', '--get-regexp', '^filter\\.'])
    )
  } catch (erreur) {
    if ((erreur as { code?: unknown }).code === 1) return []
    throw erreur
  }
}

export async function baseResolue(dossier: string, base: string): Promise<string | null> {
  try {
    return (await git(dossier, ['merge-base', base, 'HEAD'])).trim() || null
  } catch {
    // Repli réel : base inconnue de ce dépôt ; le diff se fait alors contre HEAD.
    return null
  }
}

/** Le résumé `git diff --stat` d'un dossier, contre `base` s'il est donné (commits compris),
 *  sinon contre HEAD ; puis les fichiers non suivis. `null` si rien n'a changé. */
export async function resumerDossier(
  cible: Parameters<typeof mettreEnForme>[0]
): Promise<string | null> {
  const filtres = await filtresDu(cible.dossier)
  const depart = cible.base ? await baseResolue(cible.dossier, cible.base) : null
  const stat = await git(cible.dossier, ['diff', ...OPTIONS_STAT, depart ?? 'HEAD', '--'], filtres)
  const nonSuivis = await git(
    cible.dossier,
    ['ls-files', '--others', '--exclude-standard'],
    filtres
  )
  const affichee = depart ? cible : { ...cible, base: null }
  return mettreEnForme(affichee, stat, nonSuivis.split(/\r?\n/).filter(Boolean))
}

/** Copies de travail du dépôt du dossier, d'après `git worktree list` ; le dossier en fait partie
 *  s'il est dans Git. Lève une erreur si Git échoue (dossier hors Git). */
export async function copiesDeTravailDu(dossier: string): Promise<CopieDeTravail[]> {
  return lireCopiesDeTravail(await git(dossier, ['worktree', 'list', '--porcelain']))
}

/** Le résumé joint au compte rendu d'une mission. Jamais d'exception : un projet hors Git ou un
 *  Git en échec donne une ligne qui le dit, l'erreur part dans le journal du moteur. */
export async function fichiersTouchesParLaMission(
  consigne: string,
  cheminProjet: string
): Promise<string | null> {
  try {
    const copies = await copiesDeTravailDu(cheminProjet)
    const baseProjet = (await git(cheminProjet, ['rev-parse', 'HEAD'])).trim() || null
    const cible = choisirCible(indicationDeLaConsigne(consigne), copies, cheminProjet, baseProjet)
    return await resumerDossier(cible)
  } catch (erreur) {
    console.error('Fichiers touchés par la mission : Git en échec', erreur)
    return 'Fichiers touchés : non disponibles (projet hors Git, ou Git en échec).'
  }
}
