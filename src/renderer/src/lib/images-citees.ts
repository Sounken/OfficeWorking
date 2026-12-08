// Chemins d'images cités dans un message : seul un chemin Windows absolu complet (`\` ou `/`), qui finit par
// une extension d'image, devient un lien. Un nom de dossier ou de fichier seul n'est pas deviné.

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

const texteEnChemins = (): RegExp => new RegExp(MOTIF_TEXTE, 'giu')

export function extraireCheminsImages(texte: string): string[] {
  return [...new Set(texte.match(texteEnChemins()) ?? [])]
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

/** Un chemin qui ne s'encode pas (caractère invalide) reste du texte. */
function lien(chemin: string, contenu: Noeud): Noeud {
  try {
    return { type: 'link', url: SCHEMA_IMAGE + encodeURIComponent(chemin), children: [contenu] }
  } catch {
    return contenu
  }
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
    // Un lien existant garde son texte tel quel ; un bloc de code aussi (pas de `children`).
    if (enfant.type !== 'link') transformer(enfant, source)
    return [enfant]
  })
}

/** Plugin remark : transforme les chemins d'images en liens `image-locale:`. */
export function remarkImagesCitees() {
  return (arbre: Noeud, fichier: { toString(): string }): void =>
    transformer(arbre, fichier.toString())
}
