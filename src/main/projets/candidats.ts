import { readdirSync } from 'fs'
import { tmpdir } from 'os'
import { join, relative, isAbsolute, sep } from 'path'
import { cleDeDossier } from './registre'

/** Fichiers ou dossiers dont la présence dans un dossier le désigne comme un projet. */
const MARQUES_FIXES = ['.git', 'package.json', 'CLAUDE.md', 'pyproject.toml']
// `.wdp` : projet WinDev, courant à la clinique.
const EXTENSIONS_DE_MARQUE = ['.sln', '.csproj', '.wdp']

export type RaisonEcartee = 'temporaire' | 'travail-agent' | 'sans-marque'

function estSousOuEgal(chemin: string, racine: string): boolean {
  const chemRelatif = relative(racine, chemin)
  return chemRelatif === '' || (!chemRelatif.startsWith('..') && !isAbsolute(chemRelatif))
}

/**
 * Pourquoi un dossier de conversation passée n'est pas un projet à proposer, ou `null` s'il en
 * est un. Fonction pure : `fichiers` est le contenu du dossier, `dossierTemporaire` celui du
 * système. L'existence du dossier se vérifie à part.
 */
export function raisonEcartee(
  chemin: string,
  fichiers: readonly string[],
  dossierTemporaire: string
): RaisonEcartee | null {
  const cle = cleDeDossier(chemin)
  if (estSousOuEgal(cle, cleDeDossier(dossierTemporaire))) return 'temporaire'

  const segments = cle.split(sep)
  const sousWorktrees = segments.some(
    (segment, i) => segment === '.claude' && segments[i + 1] === 'worktrees'
  )
  const dossierDeSortie = segments.some(
    (segment) => segment === 'out' || segment.startsWith('out-')
  )
  if (sousWorktrees || dossierDeSortie) return 'travail-agent'

  const minuscules = fichiers.map((fichier) => fichier.toLowerCase())
  const marque =
    MARQUES_FIXES.some((nom) => minuscules.includes(nom.toLowerCase())) ||
    minuscules.some((fichier) => EXTENSIONS_DE_MARQUE.some((ext) => fichier.endsWith(ext)))
  return marque ? null : 'sans-marque'
}

/** Même règle sur le disque ; rend `null` pour un vrai projet ; un dossier illisible est écarté comme `sans-marque`. */
export function raisonEcarteeSurDisque(chemin: string): RaisonEcartee | null {
  let fichiers: string[]
  try {
    fichiers = readdirSync(chemin)
  } catch {
    // Dossier illisible : sans marque visible, il n'est pas proposé.
    return 'sans-marque'
  }
  return raisonEcartee(join(chemin), fichiers, tmpdir())
}
