import type { ResultatLecture } from './lecture'

// Résultat d'une lecture rendu à un agent : une ligne d'en-tête et une ligne par enregistrement,
// colonnes séparées par « | ». Plus compact que du JSON, et un modèle le lit sans peine.

const SEPARATEUR = ' | '
/** Une cellule plus longue est coupée : un texte libre ou un binaire noierait le résultat. */
const LONGUEUR_MAX_CELLULE = 200
const OCTETS_MAX_AFFICHES = 32

export function mettreEnFormeResultat(resultat: ResultatLecture): string {
  const { colonnes, lignes, tronque } = resultat
  const entete = colonnes.map((nom) => echapper(nom === '' ? '(sans nom)' : nom)).join(SEPARATEUR)

  if (lignes.length === 0) return `Aucune ligne.\nColonnes : ${entete}`

  const bilan = tronque
    ? `Résultat tronqué : seules les ${lignes.length} premières lignes sont rendues (plafond de lecture). Affinez la requête (filtre, TOP, agrégat) pour voir le reste.`
    : `${lignes.length} ligne${lignes.length > 1 ? 's' : ''}.`
  const corps = lignes.map((ligne) => ligne.map(valeurLisible).join(SEPARATEUR))
  return [bilan, entete, ...corps].join('\n')
}

/** Une valeur rendue par le pilote, sur une seule ligne et sans séparateur ambigu. */
export function valeurLisible(valeur: unknown): string {
  if (valeur === null || valeur === undefined) return 'NULL'
  if (valeur instanceof Date) return valeur.toISOString()
  if (valeur instanceof Uint8Array) return binaireLisible(valeur)
  if (typeof valeur === 'string') return couper(echapper(valeur))
  if (typeof valeur === 'number' || typeof valeur === 'bigint' || typeof valeur === 'boolean') {
    return String(valeur)
  }
  return couper(echapper(JSON.stringify(valeur) ?? String(valeur)))
}

function echapper(texte: string): string {
  return texte
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/\t/g, ' ')
    .replace(/\|/g, '\\|')
}

function couper(texte: string): string {
  return texte.length > LONGUEUR_MAX_CELLULE ? `${texte.slice(0, LONGUEUR_MAX_CELLULE)}…` : texte
}

function binaireLisible(octets: Uint8Array): string {
  const hexa = Array.from(octets.subarray(0, OCTETS_MAX_AFFICHES), (octet) =>
    octet.toString(16).padStart(2, '0')
  ).join('')
  const suite = octets.length > OCTETS_MAX_AFFICHES ? `… (${octets.length} octets)` : ''
  return `0x${hexa.toUpperCase()}${suite}`
}
