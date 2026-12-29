import { app } from 'electron'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { dirname, join } from 'path'
import { ajouterAuJournal, avecReprises, remplacer } from './disque'
import { analyserLignes, estProtege, type LectureJournal } from './json'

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
  avecReprises(() => writeFileSync(provisoire, JSON.stringify(valeur, null, 2), 'utf8'))
  remplacer(provisoire, chemin)
}

/** Ajoute une ligne à un journal (un objet JSON par ligne). */
export function ajouterLigne(chemin: string, valeur: unknown): void {
  ajouterAuJournal(chemin, JSON.stringify(valeur))
}

/** Réécrit un journal en entier (un objet JSON par ligne), par renommage : une coupure ne laisse
 *  jamais un journal tronqué. */
export function ecrireLignes(chemin: string, valeurs: readonly unknown[]): void {
  const provisoire = `${chemin}.tmp`
  const contenu = valeurs.map((valeur) => `${JSON.stringify(valeur)}\n`).join('')
  avecReprises(() => writeFileSync(provisoire, contenu, 'utf8'))
  remplacer(provisoire, chemin)
}

/** Remplace les lignes d'un journal que `changer` rend modifiées. Les autres restent telles quelles,
 *  y compris les lignes abîmées. */
export function changerLignes<T>(chemin: string, changer: (valeur: T) => T): void {
  const lignes = readFileSync(chemin, 'utf8').split('\n')
  const suivantes = lignes.map((ligne) => {
    const [valeur] = analyserLignes<T>(ligne).valeurs
    if (valeur === undefined) return ligne
    const suivante = changer(valeur)
    return suivante === valeur ? ligne : JSON.stringify(suivante)
  })
  const provisoire = `${chemin}.tmp`
  avecReprises(() => writeFileSync(provisoire, suivantes.join('\n'), 'utf8'))
  remplacer(provisoire, chemin)
}

/** Journaux abîmés déjà signalés : une ligne dans la console par journal et par lancement. */
const abimesSignales = new Set<string>()

/** Lit un journal écrit par `ajouterLigne`, et dit combien de lignes abîmées il a fallu ignorer. */
export function lireJournal<T>(chemin: string): LectureJournal<T> {
  if (!existsSync(chemin)) return { valeurs: [], illisibles: 0 }
  const lecture = analyserLignes<T>(readFileSync(chemin, 'utf8'))
  if (lecture.illisibles > 0 && !abimesSignales.has(chemin)) {
    abimesSignales.add(chemin)
    console.error(`Journal « ${chemin} » : ${lecture.illisibles} ligne(s) illisible(s) ignorée(s).`)
  }
  return lecture
}

/** Les lignes lisibles d'un journal ; une liste vide s'il n'existe pas encore. */
export function lireLignes<T>(chemin: string): T[] {
  return lireJournal<T>(chemin).valeurs
}
