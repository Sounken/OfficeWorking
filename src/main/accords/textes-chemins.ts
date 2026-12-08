// Outils de lecture de texte partagés par les gardes (`dossier-donnees.ts`, `config-claude.ts`) :
// ramener un chemin ou une commande à une forme comparable, et reconnaître un nom de dossier
// écrit seul dans une commande. Fonctions pures.

/** Écritures de `%APPDATA%` et du dossier personnel, après `normaliser`. */
export const ALIAS_APPDATA = ['%appdata%', '$env:appdata', '$appdata']
export const ALIAS_HOME = [
  '~',
  '$home',
  '$env:home',
  '$env:userprofile',
  '$userprofile',
  '%userprofile%'
]
/** Caractère qui prolonge un nom de dossier : `OfficeWorking-ancien` est un autre dossier. */
export const CARACTERE_DE_NOM = '[\\p{L}\\p{N}_-]'
/** Un dossier suivi de `..` : les deux s'annulent (`a/b/../c` vaut `a/c`). */
const ALLER_RETOUR = /\/(?!\.\.?(?:\/|\s|$))[^/\s]+\/\.\.(?=\/|\s|$)/
/** Ce qui coupe une commande en mots de chemin : espace, séparateurs et opérateurs. */
const COUPURE_DE_MOT = /[\s;,|&()=+<>{}[\]]/
/** Un segment de chemin écrit en toutes lettres : ni variable, ni joker, ni `..`. */
const SEGMENT_LITTERAL = '[\\p{L}\\p{N}_.-]+'

/** Minuscules, barres droites, sans guillemets, caractères d'échappement ni allers-retours :
 *  `${env:APPDATA}` devient `$env:appdata`, `C:\\a\\b\\..\\c` devient `c:/a/c`. */
export function normaliser(texte: string): string {
  let lu = texte
    .toLowerCase()
    .replace(/[`'"^‘’‚‛“”„]/g, '')
    .replace(/\$\{([^}]*)\}/g, '$$$1')
    .replace(/\\/g, '/')
    .replace(/\/{2,}/g, '/')
    .replace(/\/\.(?=\/)/g, '')
  while (ALLER_RETOUR.test(lu)) lu = lu.replace(ALLER_RETOUR, '')
  return lu
}

export function normaliserChemin(chemin: string): string {
  return normaliser(chemin).replace(/\/+$/, '')
}

/** `dossier` vu depuis `parent` (`appdata/roaming/officeworking`), ou `null` s'il n'y est pas. */
export function sousChemin(dossier: string, parent: string): string | null {
  if (parent === '' || !dossier.startsWith(`${parent}/`)) return null
  return dossier.slice(parent.length + 1)
}

export function echapper(texte: string): string {
  return texte.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** La forme, sans qu'un nom de dossier la prolonge avant ou après. */
export function contientLaForme(texte: string, forme: string): boolean {
  const avant = new RegExp(`^${CARACTERE_DE_NOM}`, 'u').test(forme)
    ? `(?<!${CARACTERE_DE_NOM})`
    : ''
  return new RegExp(`${avant}${echapper(forme)}(?!${CARACTERE_DE_NOM})`, 'u').test(texte)
}

/** Vrai si `prefixe` (ce qui précède un nom dans son « mot » de chemin) est un chemin absolu
 *  écrit en toutes lettres, qui ne passe par aucune des `racinesInterdites` : `c:/projets/perso/`,
 *  `/c/projets/`, `~/projets/`. Un mot vide, `/`, `../`, une variable, un joker, un `+` ou un
 *  chemin qui nomme une racine interdite ne le sont pas. */
function estUnCheminAbsoluLitteral(prefixe: string, racinesInterdites: readonly string[]): boolean {
  if (racinesInterdites.some((racine) => prefixe.includes(racine))) return false
  const alias = ALIAS_HOME.find((candidat) => prefixe.startsWith(`${candidat}/`))
  const reste = alias === undefined ? prefixe : prefixe.slice(alias.length)
  const forme =
    alias === undefined
      ? `^(?:[a-z]:(?:/${SEGMENT_LITTERAL})*|(?:/${SEGMENT_LITTERAL})+)/$`
      : `^(?:/${SEGMENT_LITTERAL})*/$`
  return new RegExp(forme, 'u').test(reste) && !reste.split('/').includes('..')
}

/** Vrai si `nom` apparaît dans la commande (déjà passée par `normaliser`) comme un nom de
 *  dossier qui ne vient pas d'un chemin absolu écrit en toutes lettres : seul (`OfficeWorking\\x`,
 *  `-ChildPath OfficeWorking`), derrière une variable ou un `..`. Le nom d'un dépôt qui porte le
 *  même nom (`C:\\Projets\\OfficeWorking\\src`, `~/projets/OfficeWorking`) n'y est pas compté. */
export function nomHorsCheminAbsolu(
  lu: string,
  nom: string,
  racinesInterdites: readonly string[]
): boolean {
  const motif = new RegExp(`(?<!${CARACTERE_DE_NOM})${echapper(nom)}(?!${CARACTERE_DE_NOM})`, 'gu')
  for (const trouve of lu.matchAll(motif)) {
    const avant = lu.slice(0, trouve.index)
    let debut = avant.length
    while (debut > 0 && !COUPURE_DE_MOT.test(avant[debut - 1])) debut--
    if (!estUnCheminAbsoluLitteral(avant.slice(debut), racinesInterdites)) return true
  }
  return false
}
