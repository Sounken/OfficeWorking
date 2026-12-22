// Coloration légère du diff : mots-clés, chaînes, nombres et commentaires, ligne par ligne. Sans
// analyse du langage : un commentaire ouvert plus haut n'est reconnu que par sa forme (« * … »).

export type GenreJeton = 'mot_cle' | 'chaine' | 'nombre' | 'commentaire'

export interface Jeton {
  texte: string
  genre: GenreJeton | null
}

type Famille = 'c' | 'css' | 'diese' | 'sql'

const FAMILLES: Record<string, Famille> = {
  ts: 'c',
  tsx: 'c',
  js: 'c',
  jsx: 'c',
  mjs: 'c',
  cjs: 'c',
  json: 'c',
  java: 'c',
  cs: 'c',
  go: 'c',
  rs: 'c',
  c: 'c',
  cpp: 'c',
  h: 'c',
  php: 'c',
  css: 'css',
  scss: 'css',
  py: 'diese',
  ps1: 'diese',
  psm1: 'diese',
  sh: 'diese',
  yml: 'diese',
  yaml: 'diese',
  toml: 'diese',
  sql: 'sql'
}

const MOTS_CLES: Record<Famille, ReadonlySet<string>> = {
  c: new Set(
    'abstract any as async await boolean break case catch class const continue default delete do else enum export extends false finally for from func function if implements import in instanceof interface let namespace new null number of private protected public readonly return satisfies static string struct super switch this throw true try type typeof undefined unknown using var void while yield'.split(
      ' '
    )
  ),
  css: new Set(['important', 'from', 'to']),
  diese: new Set(
    'and as assert async await break class continue def del elif else elseif except false finally for foreach from function global if import in is lambda none not null or param pass raise return self then throw true try while with yield'.split(
      ' '
    )
  ),
  sql: new Set(
    'alter and as asc begin between by case create cross delete desc distinct drop else end exists from full group having in inner insert into is join left like not null on or order outer over partition right select set table then top union update values when where with'.split(
      ' '
    )
  )
}

const COMMENTAIRE: Record<Famille, string> = {
  c: '\\/\\/.*|\\/\\*.*?(?:\\*\\/|$)',
  css: '\\/\\*.*?(?:\\*\\/|$)',
  diese: '(?<=^|\\s)#.*',
  sql: '--.*|\\/\\*.*?(?:\\*\\/|$)'
}

// Une apostrophe après une lettre (« l'équipe ») n'ouvre pas une chaîne.
const CHAINE = `(?<![\\p{L}\\p{N}])(?:"(?:[^"\\\\]|\\\\.)*"|'(?:[^'\\\\]|\\\\.)*')|\`(?:[^\`\\\\]|\\\\.)*\``
const NOMBRE =
  '(?<![\\p{L}\\p{N}_-])(?:#[0-9a-fA-F]{3,8}\\b|\\d[\\d_]*(?:\\.\\d+)?(?:[a-z]{1,4}|%)?)'
const MOT = '[@$]?[\\p{L}_][\\p{L}\\p{N}_]*'

const MOTIFS = Object.fromEntries(
  (Object.keys(COMMENTAIRE) as Famille[]).map((famille) => [
    famille,
    new RegExp(`(${COMMENTAIRE[famille]})|(${CHAINE})|(${NOMBRE})|(${MOT})`, 'gu')
  ])
) as Record<Famille, RegExp>

/** Au-delà, une ligne (fichier compacté) reste sans couleur : la découper coûterait trop. */
const LONGUEUR_MAX = 400

export function familleDe(chemin: string): Famille | null {
  const extension = /\.([a-z0-9]+)$/i.exec(chemin)?.[1].toLowerCase()
  return (extension && FAMILLES[extension]) || null
}

/** Découpe la ligne ; les morceaux mis bout à bout redonnent toujours le texte exact. */
export function colorer(texte: string, famille: Famille | null): Jeton[] {
  if (!famille || texte.length > LONGUEUR_MAX) return [{ texte, genre: null }]
  if (famille !== 'diese' && /^\s*\*(?:\s|\/|$)/.test(texte))
    return [{ texte, genre: 'commentaire' }]

  const jetons: Jeton[] = []
  let position = 0
  const ajouter = (fin: number, genre: GenreJeton | null): void => {
    if (fin > position) jetons.push({ texte: texte.slice(position, fin), genre })
    position = fin
  }
  for (const trouve of texte.matchAll(MOTIFS[famille])) {
    const [entier, commentaire, chaine, nombre, mot] = trouve
    const genre: GenreJeton | null = commentaire
      ? 'commentaire'
      : chaine
        ? 'chaine'
        : nombre
          ? 'nombre'
          : mot && MOTS_CLES[famille].has(famille === 'c' ? mot : mot.toLowerCase())
            ? 'mot_cle'
            : null
    if (!genre) continue
    ajouter(trouve.index, null)
    ajouter(trouve.index + entier.length, genre)
  }
  ajouter(texte.length, null)
  return jetons
}
