import { execFile } from 'child_process'
import { existsSync, readFileSync } from 'fs'
import { readFile, stat } from 'fs/promises'
import { join } from 'path'
import { promisify } from 'util'
import { cheminDonnees } from '../noyau/stockage'
import {
  fichierSensible,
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
// principal.

const executer = promisify(execFile)
const TAILLE_MAX_SCRIPT = 4 * 1024 * 1024
const TAILLE_MAX_NON_SUIVI = 1024 * 1024
const DELAI_GIT_MS = 20_000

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

async function git(dossier: string, ...args: string[]): Promise<string> {
  const { stdout } = await executer('git', ['-C', dossier, ...args], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    timeout: DELAI_GIT_MS,
    windowsHide: true
  })
  return stdout
}

async function aDesCommits(dossier: string): Promise<boolean> {
  try {
    await git(dossier, 'rev-parse', '--verify', 'HEAD')
    return true
  } catch {
    // Repli réel : un dépôt sans commit n'a pas de HEAD, on compare alors à l'index.
    return false
  }
}

const OPTIONS_DIFF = ['--unified=0', '--no-color', '--no-ext-diff']

async function lireNonSuivi(dossier: string, fichier: string): Promise<FichierNonSuivi> {
  if (fichierSensible(fichier)) return { fichier, contenu: null }
  const chemin = join(dossier, fichier)
  if ((await stat(chemin)).size > TAILLE_MAX_NON_SUIVI) return { fichier, contenu: null }
  const contenu = await readFile(chemin, 'utf8')
  return { fichier, contenu: contenu.includes('\0') ? null : contenu }
}

function estAbsent(erreur: unknown): boolean {
  const code = (erreur as NodeJS.ErrnoException | null)?.code
  return code === 'ENOENT' || code === 'ENOTDIR' || code === 'EINVAL'
}

export const ACCES_GARDE_FOUS: AccesGardeFous = {
  async diffDuCommit(dossier) {
    const base = (await aDesCommits(dossier)) ? ['diff', 'HEAD'] : ['diff', '--cached']
    return git(dossier, ...base, ...OPTIONS_DIFF)
  },
  async fichiersNonSuivis(dossier) {
    const liste = await git(dossier, 'ls-files', '--others', '--exclude-standard')
    const fichiers = liste.split(/\r?\n/).filter(Boolean)
    return Promise.all(fichiers.map((fichier) => lireNonSuivi(dossier, fichier)))
  },
  async diffDuPush(dossier) {
    return git(
      dossier,
      'log',
      '-p',
      '--format=',
      ...OPTIONS_DIFF,
      '--branches',
      '--not',
      '--remotes'
    )
  },
  async lireFichier(chemin) {
    try {
      const infos = await stat(chemin)
      if (!infos.isFile()) return null
      if (infos.size > TAILLE_MAX_SCRIPT) return TROP_GROS
      return await readFile(chemin, 'utf8')
    } catch (erreur) {
      // Repli réel : un fichier nommé qui n'existe pas n'est pas exécuté. Toute autre erreur
      // remonte et fait refuser la commande.
      if (estAbsent(erreur)) return null
      throw erreur
    }
  }
}
