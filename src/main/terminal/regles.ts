import { isAbsolute, join, resolve } from 'path'
import {
  TERMINAL_COLONNES_MAX,
  TERMINAL_COLONNES_MIN,
  TERMINAL_ECRITURE_MAX,
  TERMINAL_LIGNES_MAX,
  TERMINAL_LIGNES_MIN
} from '@shared/contrat'
import { memeChemin, type CopieDeTravail } from '../missions/fichiers-touches'

// Règles du terminal de l'utilisateur : ce que la fenêtre peut demander, vérifié côté moteur.
// Fonctions pures ; le lancement est dans `terminal.ts`.

/** Seul exécutable lancé, par son chemin complet : un `powershell.exe` posé dans le dossier de
 *  départ ou plus haut dans le PATH n'est jamais pris à sa place. */
export function executablePowerShell(env: NodeJS.ProcessEnv): string {
  const windows = env['SystemRoot'] ?? env['SYSTEMROOT'] ?? 'C:\\Windows'
  return join(windows, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
}

/** Arguments figés : la fenêtre n'en passe aucun. */
export const ARGUMENTS_POWERSHELL: readonly string[] = ['-NoLogo']

/** Le dossier où le terminal démarre : le projet, ou une copie de travail que Git connaît pour
 *  le dépôt du projet. Rend le chemin tel que Git ou le projet l'écrit, jamais celui de la
 *  fenêtre. Lève une erreur en une phrase pour tout autre dossier. */
export function dossierDeDepart(
  cheminProjet: string,
  copies: readonly CopieDeTravail[],
  copieDemandee: unknown
): string {
  if (copieDemandee === undefined || copieDemandee === null || copieDemandee === '') {
    return resolve(cheminProjet)
  }
  if (typeof copieDemandee !== 'string' || !isAbsolute(copieDemandee)) {
    throw new Error('La copie de travail doit être un chemin complet.')
  }
  const copie = copies.find((c) => memeChemin(c.chemin, copieDemandee))
  if (!copie) throw new Error("Ce dossier n'est pas une copie de travail de ce projet.")
  return resolve(copie.chemin)
}

/** Une dimension de la grille, ramenée dans ses bornes. Une valeur qui n'est pas un nombre fini
 *  est refusée ; absente, elle prend la valeur par défaut. */
function dimension(valeur: unknown, min: number, max: number, defaut: number): number {
  if (valeur === undefined) return defaut
  if (typeof valeur !== 'number' || !Number.isFinite(valeur)) {
    throw new Error('Taille du terminal illisible.')
  }
  return Math.min(max, Math.max(min, Math.trunc(valeur)))
}

export const COLONNES_PAR_DEFAUT = 80
export const LIGNES_PAR_DEFAUT = 24

export function tailleDuTerminal(
  colonnes: unknown,
  lignes: unknown
): { colonnes: number; lignes: number } {
  return {
    colonnes: dimension(
      colonnes,
      TERMINAL_COLONNES_MIN,
      TERMINAL_COLONNES_MAX,
      COLONNES_PAR_DEFAUT
    ),
    lignes: dimension(lignes, TERMINAL_LIGNES_MIN, TERMINAL_LIGNES_MAX, LIGNES_PAR_DEFAUT)
  }
}

/** Ce que l'utilisateur tape : du texte, borné. Un collage plus long passe en plusieurs fois. */
export function verifierEcriture(donnees: unknown): string {
  if (typeof donnees !== 'string') throw new Error('Texte du terminal illisible.')
  if (donnees.length > TERMINAL_ECRITURE_MAX) {
    throw new Error('Texte trop long pour le terminal en une fois.')
  }
  return donnees
}

/** L'environnement du poste, sans les variables d'Electron : `ELECTRON_RUN_AS_NODE` ferait de
 *  l'application un simple Node dans ce terminal, les autres ne concernent que l'application. */
export function environnementDuTerminal(env: NodeJS.ProcessEnv): Record<string, string> {
  const propre: Record<string, string> = {}
  for (const [cle, valeur] of Object.entries(env)) {
    if (valeur === undefined || cle.toUpperCase().startsWith('ELECTRON_')) continue
    propre[cle] = valeur
  }
  return propre
}
