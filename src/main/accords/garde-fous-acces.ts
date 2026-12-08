import { execFile } from 'child_process'
import { existsSync, readFileSync } from 'fs'
import { readFile, stat } from 'fs/promises'
import { join } from 'path'
import { promisify } from 'util'
import { cheminDonnees } from '../noyau/stockage'
import {
  decoderTexte,
  fichierSensible,
  ILLISIBLE,
  LimiteDepassee,
  NOM_FICHIER_GARDE_FOUS,
  SANS_GARDE_FOU_LOCAL,
  TROP_GROS,
  validerGardeFousLocaux,
  type AccesGardeFous,
  type FichierNonSuivi,
  type LectureGardeFous
} from './garde-fous'

// Ce que les garde-fous (`garde-fous.ts`) lisent sur le disque : la liste locale, les fichiers
// qu'une commande exécute, et ce que Git enverrait. Git est lancé sans bloquer le processus
// principal, et sans rien exécuter que le dépôt désigne (hooks, filtres, diff externe…).

const executer = promisify(execFile)
const DELAI_GIT_MS = 20_000

export interface LimitesGardeFous {
  /** Taille au-delà de laquelle un script n'est pas lu (`TROP_GROS`). */
  tailleMaxScript: number
  /** Taille au-delà de laquelle un fichier non suivi n'est pas lu. */
  tailleMaxNonSuivi: number
  /** Volume total lu dans les fichiers non suivis d'un dépôt ; au-delà, refus. */
  volumeMaxNonSuivis: number
  /** Nombre de fichiers non suivis d'un dépôt ; au-delà, refus. */
  nombreMaxNonSuivis: number
}

export const LIMITES_PAR_DEFAUT: LimitesGardeFous = {
  tailleMaxScript: 4 * 1024 * 1024,
  tailleMaxNonSuivi: 1024 * 1024,
  volumeMaxNonSuivis: 32 * 1024 * 1024,
  nombreMaxNonSuivis: 5000
}

/** La liste locale des garde-fous, dans le dossier de données de l'application (hors du dépôt).
 *  Absente : aucun garde-fou local. Illisible : signalé, les commandes seront refusées. */
export function lireGardeFousLocaux(): LectureGardeFous {
  const chemin = cheminDonnees(NOM_FICHIER_GARDE_FOUS)
  if (!existsSync(chemin)) return SANS_GARDE_FOU_LOCAL
  try {
    return validerGardeFousLocaux(JSON.parse(readFileSync(chemin, 'utf8')))
  } catch (erreur) {
    // Repli réel : l'erreur devient un refus des commandes, avec son motif.
    return { ok: false, erreur: erreur instanceof Error ? erreur.message : String(erreur) }
  }
}

/** Options qui empêchent Git d'exécuter ce que le dépôt ou sa configuration désigne, et qui
 *  gardent les noms accentués tels quels dans les diffs. */
const OPTIONS_SURES = [
  '--no-pager',
  '-c',
  'core.fsmonitor=false',
  '-c',
  'core.hooksPath=NUL',
  '-c',
  'diff.external=',
  '-c',
  'core.quotePath=false'
]
const OPTIONS_DIFF = ['--unified=0', '--no-color', '--no-ext-diff', '--no-textconv']

async function lancerGit(dossier: string, args: string[]): Promise<string> {
  const { stdout } = await executer('git', [...OPTIONS_SURES, '-C', dossier, ...args], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    timeout: DELAI_GIT_MS,
    windowsHide: true
  })
  return stdout
}

/** Un filtre (`filter.<nom>.clean`, `.process`) est une commande que `git diff` lance sur les
 *  fichiers du disque : chacun de ceux que la configuration déclare est vidé pour l'appel. */
async function filtresNeutralises(dossier: string): Promise<string[]> {
  let liste: string
  try {
    liste = await lancerGit(dossier, [
      'config',
      '--name-only',
      '--get-regexp',
      String.raw`^filter\.`
    ])
  } catch (erreur) {
    // Repli réel : code 1, aucune clé `filter.` dans la configuration. Toute autre erreur remonte.
    if ((erreur as { code?: unknown }).code === 1) return []
    throw erreur
  }
  const noms = new Set(
    liste
      .split(/\r?\n/)
      .map((cle) => /^filter\.(.+)\.[^.]+$/i.exec(cle.trim())?.[1])
      .filter((nom): nom is string => nom !== undefined)
  )
  return [...noms].flatMap((nom) =>
    ['clean=', 'smudge=', 'process=', 'required=false'].flatMap((reglage) => [
      '-c',
      `filter.${nom}.${reglage}`
    ])
  )
}

async function git(dossier: string, ...args: string[]): Promise<string> {
  return lancerGit(dossier, [...(await filtresNeutralises(dossier)), ...args])
}

async function aDesCommits(dossier: string): Promise<boolean> {
  try {
    await lancerGit(dossier, ['rev-parse', '--verify', '--quiet', 'HEAD'])
    return true
  } catch {
    // Repli réel : un dépôt sans commit n'a pas de HEAD. Un dossier qui n'est pas un dépôt
    // échouera à l'appel suivant, qui fera refuser la commande.
    return false
  }
}

function estAbsent(erreur: unknown): boolean {
  const code = (erreur as NodeJS.ErrnoException | null)?.code
  return code === 'ENOENT' || code === 'ENOTDIR' || code === 'EINVAL'
}

async function fichiersNonSuivis(
  dossier: string,
  limites: LimitesGardeFous
): Promise<FichierNonSuivi[]> {
  // `-z` : noms bruts, sans les guillemets et les échappements que Git met aux noms accentués.
  const liste = await git(dossier, 'ls-files', '-z', '--others', '--exclude-standard')
  const fichiers = liste.split('\0').filter(Boolean)
  if (fichiers.length > limites.nombreMaxNonSuivis) {
    throw new LimiteDepassee(
      `Trop de fichiers non suivis à contrôler dans ${dossier} (${fichiers.length}, plafond ${limites.nombreMaxNonSuivis}).`
    )
  }
  const resultat: FichierNonSuivi[] = []
  let volume = 0
  for (const fichier of fichiers) {
    if (fichierSensible(fichier)) {
      resultat.push({ fichier, contenu: null })
      continue
    }
    const chemin = join(dossier, fichier)
    const taille = (await stat(chemin)).size
    if (taille > limites.tailleMaxNonSuivi) {
      resultat.push({ fichier, contenu: null })
      continue
    }
    volume += taille
    if (volume > limites.volumeMaxNonSuivis) {
      throw new LimiteDepassee(
        `Trop de fichiers non suivis à contrôler dans ${dossier} (plus de ${Math.round(limites.volumeMaxNonSuivis / 1024 / 1024)} Mo).`
      )
    }
    const contenu = decoderTexte(await readFile(chemin))
    resultat.push({ fichier, contenu: contenu === ILLISIBLE ? null : contenu })
  }
  return resultat
}

/** L'accès réel au disque et à Git, avec ses plafonds de lecture. */
export function creerAccesGardeFous(
  limites: LimitesGardeFous = LIMITES_PAR_DEFAUT
): AccesGardeFous {
  return {
    async diffDuCommit(dossier) {
      // Git commite l'index : un secret indexé puis retiré du disque sans nouvel `add` part
      // quand même. Le disque compte aussi, pour `commit -a` et `add … && commit`.
      const indexe = await git(dossier, 'diff', '--cached', ...OPTIONS_DIFF)
      const disque = (await aDesCommits(dossier))
        ? await git(dossier, 'diff', 'HEAD', ...OPTIONS_DIFF)
        : await git(dossier, 'diff', ...OPTIONS_DIFF)
      return `${indexe}\n${disque}`
    },
    async fichiersNonSuivis(dossier) {
      return fichiersNonSuivis(dossier, limites)
    },
    async diffDuPush(dossier) {
      // HEAD : une tête détachée n'est sur aucune branche ; --tags : une étiquette pousse aussi
      // ses commits.
      const tete = (await aDesCommits(dossier)) ? ['HEAD'] : []
      return git(
        dossier,
        'log',
        '-p',
        '--format=',
        ...OPTIONS_DIFF,
        ...tete,
        '--branches',
        '--tags',
        '--not',
        '--remotes'
      )
    },
    async lireFichier(chemin) {
      try {
        const infos = await stat(chemin)
        if (!infos.isFile()) return null
        if (infos.size > limites.tailleMaxScript) return TROP_GROS
        return decoderTexte(await readFile(chemin))
      } catch (erreur) {
        // Repli réel : un fichier nommé qui n'existe pas n'est pas exécuté. Toute autre erreur
        // remonte et fait refuser la commande.
        if (estAbsent(erreur)) return null
        throw erreur
      }
    }
  }
}

export const ACCES_GARDE_FOUS: AccesGardeFous = creerAccesGardeFous()
