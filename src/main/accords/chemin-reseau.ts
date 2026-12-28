import type { AppelOutil } from './regles'

// Ouvrir un chemin réseau (`\\hote\partage`) fait sortir du poste le nom de l'hôte et l'identité
// Windows. Un agent sans web ni commande qui lit un texte piégé pourrait donc y glisser une donnée.
// Le refus se décide sur le texte seul, avant toute résolution : résoudre le chemin suffirait à
// l'envoyer.

export const REFUS_CHEMIN_RESEAU =
  "Un chemin réseau est interdit ici, sauf dans le dossier d'un projet importé."

const CLES_DE_CHEMIN = ['file_path', 'path', 'notebook_path']
const DEBUT_RESEAU = /^\s*[\\/]{2}/
/** Dans un motif de `Glob`, un chemin peut aussi commencer dans des accolades. */
const RESEAU_DANS_UN_MOTIF = /(?:^|[{,])\s*[\\/]{2}/

const comparable = (chemin: string): string =>
  chemin.trim().replace(/\//g, '\\').replace(/\\+$/, '').toLowerCase()

/** `null` : l'appel est permis. `permis` : les dossiers ouverts en lecture à cette séance ; un projet
 *  peut être importé depuis un partage. */
export function refusCheminReseau(appel: AppelOutil, permis: readonly string[]): string | null {
  const racines = permis.filter((dossier) => DEBUT_RESEAU.test(dossier)).map(comparable)
  const estPermis = (chemin: string): boolean => {
    const lu = comparable(chemin)
    if (/(?:^|\\)\.\.(?:\\|$)/.test(lu)) return false
    return racines.some((racine) => lu === racine || lu.startsWith(`${racine}\\`))
  }
  const chemins = CLES_DE_CHEMIN.map((cle) => appel.entree[cle]).filter(
    (valeur): valeur is string => typeof valeur === 'string' && DEBUT_RESEAU.test(valeur)
  )
  const { pattern } = appel.entree
  if (appel.outil === 'Glob' && typeof pattern === 'string' && RESEAU_DANS_UN_MOTIF.test(pattern)) {
    // Avec des accolades, le motif désigne plusieurs chemins : aucun n'est cherché.
    if (/[{}]/.test(pattern)) return REFUS_CHEMIN_RESEAU
    chemins.push(pattern)
  }
  return chemins.every(estPermis) ? null : REFUS_CHEMIN_RESEAU
}
