import { existsSync, readFileSync, renameSync } from 'fs'

// Lecture des fichiers JSON de l'application, sans Electron : testable seule.

/** Un éditeur Windows (Bloc-notes, PowerShell 5) peut ajouter une marque d'ordre des octets. */
export function sansMarqueOctets(texte: string): string {
  return texte.charCodeAt(0) === 0xfeff ? texte.slice(1) : texte
}

export function analyserJson<T>(texte: string): T {
  return JSON.parse(sansMarqueOctets(texte)) as T
}

/** Lit un fichier JSON ; rend `defaut` s'il n'existe pas encore. Lève une erreur s'il est illisible. */
export function lireJson<T>(chemin: string, defaut: T): T {
  if (!existsSync(chemin)) return defaut
  return analyserJson<T>(readFileSync(chemin, 'utf8'))
}

export interface LectureJournal<T> {
  valeurs: T[]
  /** Lignes abîmées, ignorées : une écriture coupée par une panne en laisse une au plus. */
  illisibles: number
}

/** Lit un journal (un objet JSON par ligne). Une ligne abîmée est comptée et ignorée : elle ne
 *  rend pas le reste illisible. Le fichier n'est pas touché. */
export function analyserLignes<T>(texte: string): LectureJournal<T> {
  const valeurs: T[] = []
  let illisibles = 0
  for (const ligne of sansMarqueOctets(texte).split('\n')) {
    if (ligne.trim() === '') continue
    try {
      valeurs.push(analyserJson<T>(ligne))
    } catch {
      illisibles += 1
    }
  }
  return { valeurs, illisibles }
}

/** Fichiers illisibles qui n'ont pas pu être mis de côté : `ecrireJson` refuse de les remplacer. */
const proteges = new Set<string>()

export function estProtege(chemin: string): boolean {
  return proteges.has(chemin)
}

/** Premier nom libre à côté du fichier : `x.json.illisible`, puis `x.json.illisible-2`… */
function nomDeCote(chemin: string): string {
  const base = `${chemin}.illisible`
  if (!existsSync(base)) return base
  for (let rang = 2; ; rang++) {
    const nom = `${base}-${rang}`
    if (!existsSync(nom)) return nom
  }
}

export interface LectureTolerante<T> {
  valeur: T
  /** Fichier illisible gardé à côté ; `null` si la lecture a réussi ou que le fichier manquait. */
  misDeCote: string | null
}

/**
 * Lit un fichier JSON dont l'application peut se passer (réglages) : un fichier illisible est
 * renommé à côté, jamais effacé, et `defaut` s'applique. Si le renommage échoue, le fichier est
 * protégé pour la durée du lancement : `ecrireJson` refuse de l'écraser.
 */
export function lireJsonTolerant<T>(chemin: string, defaut: T): LectureTolerante<T> {
  try {
    return { valeur: lireJson(chemin, defaut), misDeCote: null }
  } catch (erreur) {
    try {
      const deCote = nomDeCote(chemin)
      renameSync(chemin, deCote)
      console.error(
        `Fichier illisible, gardé sous « ${deCote} » ; les valeurs par défaut s'appliquent :`,
        erreur
      )
      return { valeur: defaut, misDeCote: deCote }
    } catch (erreurRenommage) {
      proteges.add(chemin)
      console.error(
        `Fichier illisible « ${chemin} », impossible à mettre de côté : il ne sera pas remplacé pendant ce lancement.`,
        erreur,
        erreurRenommage
      )
      return { valeur: defaut, misDeCote: null }
    }
  }
}
