import { execFile } from 'child_process'
import { promisify } from 'util'
import { nettoyerSortie } from './regles'

// Git lancé pour une action de l'utilisateur, comme dans son terminal : ses hooks, ses filtres et
// sa signature s'appliquent. Les lectures passent, elles, par les réglages neutres de
// `missions/fichiers-touches-acces.ts`.

const executer = promisify(execFile)

/** Variables qui feraient agir Git sur un autre dépôt ou un autre index que ceux du dossier. */
const VARIABLES_DE_DEPOT = [
  'GIT_DIR',
  'GIT_WORK_TREE',
  'GIT_INDEX_FILE',
  'GIT_COMMON_DIR',
  'GIT_OBJECT_DIRECTORY',
  'GIT_ALTERNATE_OBJECT_DIRECTORIES',
  'GIT_NAMESPACE',
  'GIT_PREFIX',
  'GIT_CONFIG_PARAMETERS',
  'GIT_CONFIG_COUNT'
]

function environnement(): NodeJS.ProcessEnv {
  // Sans terminal, une question de Git attendrait sans fin. Le gestionnaire d'identifiants du poste
  // garde sa propre fenêtre.
  const env: NodeJS.ProcessEnv = { ...process.env, GIT_TERMINAL_PROMPT: '0' }
  for (const nom of VARIABLES_DE_DEPOT) delete env[nom]
  return env
}

export type SortieGit =
  | { reussi: true }
  /** `expire` : arrêté après le délai ; sinon Git (ou un hook) a refusé, `detail` dit pourquoi. */
  | { reussi: false; expire: boolean; detail: string | null }

/** Lance une commande Git qui agit. Un refus de Git est une valeur ; Git introuvable ou toute autre
 *  panne de lancement est une exception. */
export async function agirAvecGit(
  dossier: string,
  args: readonly string[],
  delaiMs: number
): Promise<SortieGit> {
  try {
    const promesse = executer('git', ['-C', dossier, ...args], {
      encoding: 'utf8',
      maxBuffer: 16 * 1024 * 1024,
      timeout: delaiMs,
      windowsHide: true,
      env: environnement()
    })
    promesse.child.stdin?.end()
    await promesse
    return { reussi: true }
  } catch (erreur) {
    const { code, killed, stdout, stderr } = erreur as {
      code?: unknown
      killed?: boolean
      stdout?: string
      stderr?: string
    }
    const expire = killed === true && typeof code !== 'string'
    if (!expire && typeof code !== 'number') throw erreur
    return { reussi: false, expire, detail: nettoyerSortie(`${stdout ?? ''}\n${stderr ?? ''}`) }
  }
}
