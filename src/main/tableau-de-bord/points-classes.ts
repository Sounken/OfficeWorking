import { cheminDonnees, ecrireJson, lireJsonTolerant } from '../noyau/stockage'

// Les points « À décider » / « Non vérifié » de l'accueil que l'utilisateur a classés. Le moteur
// garde les clés telles que l'interface les calcule, sans les interpréter : un petit fichier JSON.

const LONGUEUR_MAX_CLE = 200

interface FichierPointsClasses {
  cles: string[]
}

function fichier(): string {
  return cheminDonnees('points-classes.json')
}

/** Les clés enregistrées. Un fichier illisible est gardé à côté (`.illisible`) et la liste repart
 *  vide : l'accueil ne doit pas s'arrêter là. Les valeurs qui ne sont pas des textes sont écartées. */
export function lirePointsClasses(): string[] {
  const { valeur } = lireJsonTolerant<unknown>(fichier(), { cles: [] })
  const cles =
    typeof valeur === 'object' && valeur !== null && 'cles' in valeur ? valeur.cles : null
  return Array.isArray(cles) ? cles.filter((cle): cle is string => typeof cle === 'string') : []
}

function verifierCle(cle: unknown): asserts cle is string {
  if (typeof cle !== 'string' || cle === '' || cle.length > LONGUEUR_MAX_CLE) {
    throw new Error(`La clé d'un point doit être un texte de 1 à ${LONGUEUR_MAX_CLE} caractères.`)
  }
}

function enregistrer(cles: string[]): string[] {
  const contenu: FichierPointsClasses = { cles }
  ecrireJson(fichier(), contenu)
  return cles
}

export function classerPoint(cle: unknown): string[] {
  verifierCle(cle)
  const cles = lirePointsClasses()
  return cles.includes(cle) ? cles : enregistrer([...cles, cle])
}

export function declasserPoint(cle: unknown): string[] {
  verifierCle(cle)
  const cles = lirePointsClasses()
  return cles.includes(cle) ? enregistrer(cles.filter((autre) => autre !== cle)) : cles
}
