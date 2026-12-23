// Chemins d'images cités dans un message : seul un chemin Windows absolu complet (`\` ou `/`), qui finit par
// une extension d'image, devient un lien, ou une vignette s'il est écrit comme une image Markdown. Un nom de
// dossier ou de fichier seul n'est pas deviné.

const INTERDITS = String.raw`\\/:*?"<>|\r\n\x60`
const SEPARATEUR = String.raw`[\\/]`
/** Le moteur accepte `C:/…` comme `C:\…`. Le lecteur de disque ne suit pas une lettre (`https://`). */
const DEBUT = String.raw`(?<![A-Za-z])[A-Za-z]:${SEPARATEUR}(?:[^${INTERDITS}]+${SEPARATEUR})*`
const EXTENSION = String.raw`\.(?:png|jpe?g|gif|webp)`
/** Dans un texte, le nom du fichier n'a pas d'espace : la phrase qui suit ne s'y rattache pas. */
const MOTIF_TEXTE = `${DEBUT}[^${INTERDITS}\\s]+?${EXTENSION}(?![\\p{L}\\p{N}_])`
/** Dans du code en ligne, le chemin est tout le contenu : le nom peut avoir des espaces. */
const MOTIF_CODE = `^${DEBUT}[^${INTERDITS}]+?${EXTENSION}$`

/** Préfixe d'adresse des liens que ce module ajoute à l'arbre Markdown. */
export const SCHEMA_IMAGE = 'image-locale:'

/** `<` exclu de la seconde branche : lu de deux façons, il rendait la recherche exponentielle et
 *  figeait la fenêtre sur un message plein de balises. */
const IMAGE_MARKDOWN = /!\[[^\]]*\]\((?:<[^>\n]*>|[^)\n<])*\)/g
/** Un bloc encore ouvert (réponse en cours d'écriture) va jusqu'à la fin du texte. */
const BLOC_DE_CODE = /^ *(```|~~~)[\s\S]*?(?:^ *\1|(?![\s\S]))/gm
/** L'adresse d'un lien ou d'une image, telle qu'écrite : `](chemin)` ou `](<chemin avec espace>)`. */
const CIBLE = /\]\(\s*(?:<([^>\n]+)>|(\S+?))(?:\s+["'(][^\n]*)?\s*\)$/

const texteEnChemins = (): RegExp => new RegExp(MOTIF_TEXTE, 'giu')

export function extraireCheminsImages(texte: string): string[] {
  return [...new Set(texte.match(texteEnChemins()) ?? [])]
}

/** `C:/a.png` et `c:\a.png` sont le même fichier : Windows ignore la casse. */
const memeFichier = (a: string, b: string): boolean =>
  a.replaceAll('/', '\\').toLowerCase() === b.replaceAll('/', '\\').toLowerCase()

/** Les images qu'un message cite sans les afficher lui-même : ni celles écrites `![…](…)`, déjà
 *  montrées à leur place, ni les chemins d'un bloc de code (une commande, une sortie). */
export function cheminsAMontrer(texte: string): string[] {
  const horsCode = texte.replace(BLOC_DE_CODE, '')
  const dejaMontrees = extraireCheminsImages((horsCode.match(IMAGE_MARKDOWN) ?? []).join('\n'))
  return extraireCheminsImages(horsCode.replace(IMAGE_MARKDOWN, '')).filter(
    (chemin, i, cites) =>
      !dejaMontrees.some((montree) => memeFichier(montree, chemin)) &&
      cites.findIndex((cite) => memeFichier(cite, chemin)) === i
  )
}

/** Une adresse mal encodée (écrite par un agent) n'est pas un chemin : le lien reste ordinaire,
 *  au lieu de faire tomber l'affichage du fil. */
export function cheminDeLAdresse(href: string | undefined): string | null {
  if (!href?.startsWith(SCHEMA_IMAGE)) return null
  try {
    return decodeURIComponent(href.slice(SCHEMA_IMAGE.length))
  } catch {
    return null
  }
}

export interface Noeud {
  type: string
  value?: string
  url?: string
  children?: Noeud[]
  position?: { start: { offset?: number }; end: { offset?: number } }
}

/** Un chemin qui ne s'encode pas (caractère invalide) n'a pas d'adresse : il reste du texte. */
function adresseImage(chemin: string): string | null {
  try {
    return SCHEMA_IMAGE + encodeURIComponent(chemin)
  } catch {
    return null
  }
}

function lien(chemin: string, contenu: Noeud): Noeud {
  const url = adresseImage(chemin)
  return url === null ? contenu : { type: 'link', url, children: [contenu] }
}

/** Les antislashs d'échappement Markdown (`\.`, `\_`) retirés du texte hors chemin. */
const sansEchappements = (texte: string): string => texte.replace(/\\([!-/:-@[-`{-~])/g, '$1')

/** Texte découpé : les chemins d'images deviennent des liens, le reste reste du texte. */
function decouperTexte(brut: string): Noeud[] {
  const morceaux: Noeud[] = []
  let fin = 0
  const ajouterTexte = (valeur: string): void => {
    if (valeur) morceaux.push({ type: 'text', value: sansEchappements(valeur) })
  }
  for (const trouve of brut.matchAll(texteEnChemins())) {
    ajouterTexte(brut.slice(fin, trouve.index))
    morceaux.push(lien(trouve[0], { type: 'text', value: trouve[0] }))
    fin = trouve.index + trouve[0].length
  }
  ajouterTexte(brut.slice(fin))
  return morceaux
}

/** Le texte d'un nœud tel qu'il est écrit dans le message : Markdown y a déjà retiré les
 *  antislashs, et un chemin Windows en contient (`\.claude`, `\_sauvegardes`). */
function texteBrut(noeud: Noeud, source: string): string {
  const debut = noeud.position?.start.offset
  const fin = noeud.position?.end.offset
  return debut === undefined || fin === undefined ? (noeud.value ?? '') : source.slice(debut, fin)
}

/** Le chemin d'image que vise un lien ou une image, ou `null`. Lu dans le message : Markdown
 *  retire des antislashs du chemin, et react-markdown prend `C:` pour un protocole interdit. */
function cheminVise(noeud: Noeud, source: string): string | null {
  const trouve = CIBLE.exec(texteBrut(noeud, source))
  if (!trouve) return null
  let chemin = trouve[1] ?? trouve[2]
  try {
    chemin = decodeURI(chemin)
  } catch {
    // Un `%` qui fait partie du nom du fichier : le chemin est déjà le bon.
  }
  return new RegExp(MOTIF_CODE, 'iu').test(chemin) ? chemin : null
}

function transformer(parent: Noeud, source: string): void {
  if (!parent.children) return
  parent.children = parent.children.flatMap((enfant): Noeud[] => {
    if (enfant.type === 'text' && enfant.value) {
      const brut = texteBrut(enfant, source)
      return texteEnChemins().test(brut) ? decouperTexte(brut) : [enfant]
    }
    // Le code en ligne ne devient un lien que s'il ne contient que le chemin.
    if (enfant.type === 'inlineCode' && enfant.value) {
      const chemin = enfant.value.trim()
      return new RegExp(MOTIF_CODE, 'iu').test(chemin) ? [lien(chemin, enfant)] : [enfant]
    }
    if (enfant.type === 'link' || enfant.type === 'image') {
      const chemin = cheminVise(enfant, source)
      const adresse = chemin === null ? null : adresseImage(chemin)
      if (adresse !== null) enfant.url = adresse
    }
    // Un lien existant garde son texte tel quel ; un bloc de code aussi (pas de `children`).
    if (enfant.type !== 'link') transformer(enfant, source)
    return [enfant]
  })
}

/** Plugin remark : donne aux chemins d'images, cités ou visés, une adresse `image-locale:`. */
export function remarkImagesCitees() {
  return (arbre: Noeud, fichier: { toString(): string }): void =>
    transformer(arbre, fichier.toString())
}
