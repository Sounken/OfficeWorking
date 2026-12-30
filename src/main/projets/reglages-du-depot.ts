import { readFileSync, statSync } from 'fs'
import { join } from 'path'
import { git } from '../missions/fichiers-touches-acces'
import { rendreLisible } from '../serveurs/saisie'

// Ce qu'un dépôt récupéré ferait faire à Claude Code sans passer par les accords ni les garde-fous :
// ses hooks, ses serveurs d'outils, les droits qu'il s'accorde, les commandes glissées dans ses
// skills. Une alerte, pas une frontière : du code lancé par ces fichiers n'est pas lu.

const REGLAGES = /^(?:(?:.+\/)?\.claude\/settings(?:\.local)?\.json|(?:.+\/)?\.mcp\.json)$/i
/** Claude Code trouve aussi les skills d'un sous-dossier. */
const TEXTES = /^(?:.+\/)?\.claude\/(?:skills|commands|agents)\/.+\.md$/i
/** Dans une skill : une commande lancée à son ouverture, ou une clé d'en-tête qui donne des droits. */
const AGIT_DANS_UN_TEXTE =
  /!`|```!|\b(?:hooks|allowed-tools|permissionMode|mcpServers)["']?[^\S\n]*:/i
/** Les seuls réglages connus pour n'agir sur rien ; tout autre se montre, même inconnu. */
const SANS_EFFET = new Set(['$schema', 'claudeMdExcludes', 'includeCoAuthoredBy'])
const LONGUEUR_MAX = 20_000

function reglageAgit(texte: string): boolean {
  try {
    const lu: unknown = JSON.parse(texte)
    if (typeof lu !== 'object' || lu === null || Array.isArray(lu)) return true
    return Object.keys(lu).some((cle) => !SANS_EFFET.has(cle))
  } catch {
    return true
  }
}

/** Les fichiers à lire avant d'importer le dépôt ; `null` si aucun n'agit. `lire` rend le texte
 *  d'un fichier du dépôt, `null` s'il n'y est pas. */
export function reglagesQuiAgissent(
  fichiers: string[],
  lire: (fichier: string) => string | null
): string | null {
  const trouves = fichiers.flatMap((fichier) => {
    const reglage = REGLAGES.test(fichier)
    if (!reglage && !TEXTES.test(fichier)) return []
    const texte = lire(fichier)
    if (texte === null) return []
    if (!(reglage ? reglageAgit(texte) : AGIT_DANS_UN_TEXTE.test(texte))) return []
    const montre =
      texte.length > LONGUEUR_MAX
        ? `${texte.slice(0, LONGUEUR_MAX)}\n[… la suite est dans le fichier]`
        : texte
    return [`${fichier}\n${rendreLisible(montre.replaceAll('\r\n', '\n').trimEnd())}`]
  })
  return trouves.length === 0 ? null : trouves.join('\n\n')
}

/** La même question, posée à un dépôt du disque. */
export async function reglagesDuDepot(dossier: string): Promise<string | null> {
  const fichiers = (await git(dossier, ['ls-files', '-z'])).split('\0').filter(Boolean)
  return reglagesQuiAgissent(fichiers, (fichier) => {
    const chemin = join(dossier, fichier)
    return statSync(chemin, { throwIfNoEntry: false })?.isFile()
      ? readFileSync(chemin, 'utf8')
      : null
  })
}
