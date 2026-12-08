import { COMMANDE_CARACTERES_MAX, COMMANDE_LIGNES_MAX, type CommandeAction } from '@shared/contrat'

// Ce que le fil garde d'une commande Bash ou PowerShell : la commande et sa sortie, bornées
// pour que le journal du fil reste léger. Fonctions pures.

const OUTILS_DE_COMMANDE = new Set(['Bash', 'PowerShell'])

/** Couleurs et déplacements du curseur d'un terminal : illisibles dans le fil. */
// eslint-disable-next-line no-control-regex
const SEQUENCES_TERMINAL = /\x1b\[[0-9;?]*[ -/]*[@-~]/g

export interface Borne {
  lignes: number
  caracteres: number
}

const BORNE_PAR_DEFAUT: Borne = { lignes: COMMANDE_LIGNES_MAX, caracteres: COMMANDE_CARACTERES_MAX }

const nombre = new Intl.NumberFormat('fr-FR')

/** Garde le début et la fin d'un texte trop long ; le milieu devient une ligne qui dit ce qui
 *  manque. La fin compte souvent plus que le début (l'erreur d'une compilation, le résumé des
 *  tests) : on garde autant de l'un que de l'autre. */
export function bornerTexte(
  texte: string,
  borne: Borne = BORNE_PAR_DEFAUT
): { texte: string; tronque: boolean } {
  let resultat = texte.replace(/\r\n?/g, '\n').replace(SEQUENCES_TERMINAL, '')
  let tronque = false

  const lignes = resultat.split('\n')
  if (lignes.length > borne.lignes) {
    const tete = Math.ceil((borne.lignes - 1) / 2)
    const queue = borne.lignes - 1 - tete
    const masquees = lignes.length - tete - queue
    resultat = [
      ...lignes.slice(0, tete),
      `… ${nombre.format(masquees)} lignes masquées …`,
      ...lignes.slice(lignes.length - queue)
    ].join('\n')
    tronque = true
  }

  // Compté en points de code : une coupe ne tombe jamais au milieu d'un emoji.
  const caracteres = [...resultat]
  if (caracteres.length > borne.caracteres) {
    const marque = (n: number): string => `\n… ${nombre.format(n)} caractères masqués …\n`
    const place = Math.max(0, borne.caracteres - marque(caracteres.length).length)
    const tete = Math.ceil(place / 2)
    const queue = place - tete
    const masques = caracteres.length - tete - queue
    resultat =
      caracteres.slice(0, tete).join('') +
      marque(masques) +
      caracteres.slice(caracteres.length - queue).join('')
    tronque = true
  }

  return { texte: resultat, tronque }
}

/** Le texte du résultat d'un outil : une chaîne, ou des blocs dont on garde le texte. */
export function texteDuResultat(contenu: unknown): string {
  if (typeof contenu === 'string') return contenu
  if (!Array.isArray(contenu)) return ''
  return contenu
    .map((bloc: unknown) =>
      typeof bloc === 'object' &&
      bloc !== null &&
      (bloc as { type?: unknown }).type === 'text' &&
      typeof (bloc as { text?: unknown }).text === 'string'
        ? (bloc as { text: string }).text
        : ''
    )
    .filter((morceau) => morceau !== '')
    .join('\n')
}

/** La commande d'un appel Bash ou PowerShell, sans sortie encore ; `null` pour un autre outil. */
export function commandeDepuisEntree(
  outil: string,
  entree: Record<string, unknown>
): CommandeAction | null {
  if (!OUTILS_DE_COMMANDE.has(outil)) return null
  const brute = typeof entree['command'] === 'string' ? entree['command'] : ''
  const description =
    typeof entree['description'] === 'string' && entree['description'].trim() !== ''
      ? entree['description'].replace(/\s+/g, ' ').trim()
      : null
  const commande = bornerTexte(brute)
  return { description, entree: commande.texte, sortie: null, tronquee: commande.tronque }
}

/** La commande complétée de sa sortie, bornée. */
export function avecSortie(commande: CommandeAction, contenu: unknown): CommandeAction {
  const sortie = bornerTexte(texteDuResultat(contenu))
  return { ...commande, sortie: sortie.texte, tronquee: commande.tronquee || sortie.tronque }
}
