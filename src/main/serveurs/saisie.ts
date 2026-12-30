import { ErreurServeur } from './erreurs'

// Règles de saisie, sans Electron : testables seules.

const HOTE = /^[\p{L}\p{N}][\p{L}\p{N}._:-]*$/u
const PORT_MAX = 65_535
/** Forme qu'affiche `ssh-keygen -lf` : SHA-256 en base64, sans remplissage. */
const EMPREINTE = /^SHA256:[A-Za-z0-9+/]{43}$/
/** Au-delà, l'utilisateur ne peut plus lire d'un coup d'œil ce qu'il accorde. */
export const LONGUEUR_MAX_COMMANDE = 2000
/** Caractères de contrôle (hors tabulation et saut de ligne), caractères qu'Unicode dit sans
 *  affichage, et blancs autres que l'espace : ils feraient lire à l'utilisateur autre chose que ce
 *  qui partirait. U+2800 (braille vide) s'affiche comme un blanc sans en être un pour Unicode. */
const CARACTERES_TROMPEURS = /[^\P{C}\t\n]|\p{Default_Ignorable_Code_Point}|[^\P{Z} ]|\u2800/u
/** Un long blanc, en largeur ou en hauteur, qui pousserait la suite de la commande hors de vue. */
const LONG_BLANC = /[^\S\n]{20,}|(?:\n[^\S\n]*){4,}/

export function verifierAdresse(hote: string, port: number): void {
  if (hote === '') throw new ErreurServeur("L'adresse du serveur est obligatoire.")
  if (!HOTE.test(hote)) {
    throw new ErreurServeur(`L'adresse « ${hote} » n'est pas valide : écrivez un nom ou une IP.`)
  }
  if (!Number.isInteger(port) || port < 1 || port > PORT_MAX) {
    throw new ErreurServeur(`Le port doit être un nombre entre 1 et ${PORT_MAX}.`)
  }
}

export function estUneEmpreinte(texte: string): boolean {
  return EMPREINTE.test(texte)
}

/** Ce qui ferait lire à l'utilisateur autre chose que le texte ; `null` s'il se lit tel quel. */
export function defautDeLecture(texte: string): string | null {
  if (CARACTERES_TROMPEURS.test(texte)) {
    return 'contient des caractères invisibles ou des espaces spéciaux : retire-les.'
  }
  if (LONG_BLANC.test(texte)) {
    return "contient un long blanc, qui en cacherait la suite à l'utilisateur : retire-le."
  }
  return null
}

/** Le même texte, avec ce qui tromperait l'œil écrit en clair : pour un contenu qu'on ne peut pas
 *  refuser, car une espace insécable ou un émoji y sont légitimes. */
export function rendreLisible(texte: string): string {
  return texte
    .replace(
      new RegExp(CARACTERES_TROMPEURS, 'gu'),
      (lu) => `\\u{${lu.codePointAt(0)?.toString(16)}}`
    )
    .replace(new RegExp(LONG_BLANC, 'g'), (blanc) => ` [${blanc.length} blancs] `)
}

/** La commande exacte part au serveur telle que l'utilisateur la lit dans la demande d'accord :
 *  ce qui ne se lirait pas est refusé avant de la lui montrer. */
export function verifierCommande(commande: string): void {
  if (commande.trim() === '') throw new ErreurServeur('La commande est vide.')
  if (commande.length > LONGUEUR_MAX_COMMANDE) {
    throw new ErreurServeur(
      `La commande dépasse ${LONGUEUR_MAX_COMMANDE} caractères : l'utilisateur doit pouvoir la lire avant de l'accorder.`
    )
  }
  const defaut = defautDeLecture(commande)
  if (defaut) throw new ErreurServeur(`La commande ${defaut}`)
}
