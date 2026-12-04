import { app } from 'electron'
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'fs'
import { dirname, join } from 'path'

// Les données de l'application vivent dans le dossier de l'utilisateur, hors du dépôt :
// projets importés, équipe, fils, journaux. Des fichiers JSON suffisent à ce volume.

/** Chemin d'un fichier de données de l'application ; crée son dossier au besoin. */
export function cheminDonnees(...segments: string[]): string {
  const chemin = join(app.getPath('userData'), 'donnees', ...segments)
  mkdirSync(dirname(chemin), { recursive: true })
  return chemin
}

/** Lit un fichier JSON écrit par l'application ; rend `defaut` s'il n'existe pas encore. */
export function lireJson<T>(chemin: string, defaut: T): T {
  if (!existsSync(chemin)) return defaut
  return JSON.parse(readFileSync(chemin, 'utf8')) as T
}

/** Écrit le fichier en entier, par renommage : une coupure ne laisse jamais un fichier tronqué. */
export function ecrireJson(chemin: string, valeur: unknown): void {
  const provisoire = `${chemin}.tmp`
  writeFileSync(provisoire, JSON.stringify(valeur, null, 2), 'utf8')
  renameSync(provisoire, chemin)
}

/** Ajoute une ligne à un journal (un objet JSON par ligne). */
export function ajouterLigne(chemin: string, valeur: unknown): void {
  appendFileSync(chemin, `${JSON.stringify(valeur)}\n`, 'utf8')
}

/** Lit un journal écrit par `ajouterLigne` ; rend une liste vide s'il n'existe pas encore. */
export function lireLignes<T>(chemin: string): T[] {
  if (!existsSync(chemin)) return []
  return readFileSync(chemin, 'utf8')
    .split('\n')
    .filter((ligne) => ligne.trim() !== '')
    .map((ligne) => JSON.parse(ligne) as T)
}
