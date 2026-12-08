import { app } from 'electron'
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'fs'
import { dirname, join } from 'path'
import { analyserJson, estProtege, sansMarqueOctets } from './json'

export { lireJson, lireJsonTolerant } from './json'

// Les données de l'application vivent dans le dossier de l'utilisateur, hors du dépôt :
// projets importés, équipe, fils, journaux. Des fichiers JSON suffisent à ce volume.

/** Chemin d'un fichier de données de l'application ; crée son dossier au besoin. */
export function cheminDonnees(...segments: string[]): string {
  const chemin = join(app.getPath('userData'), 'donnees', ...segments)
  mkdirSync(dirname(chemin), { recursive: true })
  return chemin
}

/** Écrit le fichier en entier, par renommage : une coupure ne laisse jamais un fichier tronqué. */
export function ecrireJson(chemin: string, valeur: unknown): void {
  if (estProtege(chemin)) {
    throw new Error(
      `Le fichier « ${chemin} » est illisible et n'a pas pu être mis de côté : il n'est pas remplacé. Déplacez-le, puis relancez l'application.`
    )
  }
  const provisoire = `${chemin}.tmp`
  writeFileSync(provisoire, JSON.stringify(valeur, null, 2), 'utf8')
  renameSync(provisoire, chemin)
}

/** Ajoute une ligne à un journal (un objet JSON par ligne). */
export function ajouterLigne(chemin: string, valeur: unknown): void {
  appendFileSync(chemin, `${JSON.stringify(valeur)}\n`, 'utf8')
}

/** Réécrit un journal en entier (un objet JSON par ligne), par renommage : une coupure ne laisse
 *  jamais un journal tronqué. */
export function ecrireLignes(chemin: string, valeurs: readonly unknown[]): void {
  const provisoire = `${chemin}.tmp`
  const contenu = valeurs.map((valeur) => `${JSON.stringify(valeur)}\n`).join('')
  writeFileSync(provisoire, contenu, 'utf8')
  renameSync(provisoire, chemin)
}

/** Lit un journal écrit par `ajouterLigne` ; rend une liste vide s'il n'existe pas encore. */
export function lireLignes<T>(chemin: string): T[] {
  if (!existsSync(chemin)) return []
  return sansMarqueOctets(readFileSync(chemin, 'utf8'))
    .split('\n')
    .filter((ligne) => ligne.trim() !== '')
    .map((ligne) => analyserJson<T>(ligne))
}
