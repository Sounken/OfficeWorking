import { BANQUE_CANAL, type Banque, type EntreeBanque, type SituationCanal } from './banque-canal'
import type { MetierCanal } from './metiers'
import { TEXTE_MAX } from './regles-canal'

// Le tirage des phrases du canal : la banque (`banque-canal.ts`) est à part, écrite à la main.
// Aucun appel à Claude, donc aucun coût d'usage. Le bureau a sa propre banque
// (`renderer/bureau/repliques.ts`), que le moteur ne peut pas importer.

export { BANQUE_CANAL, type Banque, type EntreeBanque, type SituationCanal } from './banque-canal'

export const SITUATIONS_CANAL = Object.keys(BANQUE_CANAL) as SituationCanal[]

/** Ce que les phrases peuvent citer. Un emplacement fourni vide vaut absent : la phrase qui en
 *  a besoin n'est pas tirée. `titre`, `precedente`, `resume` et `fait` sont du texte libre,
 *  raccourci à l'insertion. */
export interface VariablesPhrase {
  /** Prénom de l'agent à qui l'on s'adresse (confiée). */
  agent?: string
  /** Prénom du chef d'équipe. */
  chef?: string
  /** Prénom d'un collègue qui peut relire ou répondre. */
  relecteur?: string
  /** Prénom du collègue interrogé. */
  collegue?: string
  /** Prénom de celui qui avait posé la question. */
  demandeur?: string
  /** Titre de la mission, tel que le chef l'a écrit. */
  titre?: string
  /** Résumé d'une question ou d'une réponse. */
  resume?: string
  /** Durée de la mission, lisible (`dureeLisible`). */
  duree?: string
  /** Collègues occupés, nom accordé (`collegues`). */
  occupes?: string
  /** Prénom d'un collègue qui attend un accord. */
  attente?: string
  /** Titre de la mission précédente du même agent dans ce projet. */
  precedente?: string
  /** Rubrique « Fait » du compte rendu. */
  fait?: string
  /** Prénom de l'agent qui a livré et interpellé le relecteur (`reponse_relecteur`). */
  livreur?: string
}

type NomVariable = keyof VariablesPhrase

/** Textes courts, coupés à `TITRE_MAX`. */
const LIBRES: ReadonlySet<NomVariable> = new Set(['titre', 'precedente'])
/** Textes longs, Markdown possible, résumés dans la place qui reste. */
const LONGUES: ReadonlySet<NomVariable> = new Set(['resume', 'fait'])

const TITRE_MAX = 80
/** Place gardée à un texte long quand la phrase a aussi un titre. */
const PLACE_LONGUE_MIN = 60

/** Phrases retenues par projet et par situation, avant qu'une phrase puisse revenir. */
export const MEMOIRE_CANAL = 10

/** Phrases récentes, par clé (un projet) puis par situation : le modèle, pas le texte rempli, le
 *  plus récent en dernier. Sérialisable tel quel. */
export type MemoireCanal = Record<string, Partial<Record<SituationCanal, string[]>>>

export function texteDeLEntree(entree: EntreeBanque): string {
  return typeof entree === 'string' ? entree : entree.texte
}

function pourCeMetier(entree: EntreeBanque, metier: MetierCanal | null): boolean {
  return typeof entree === 'string' || (metier !== null && entree.metiers.includes(metier))
}

/** Taille de la mémoire d'une situation : jamais toute la liste, sinon plus rien ne sortirait. */
export function tailleMemoire(banque: Banque, situation: SituationCanal, memoire: number): number {
  return Math.max(1, Math.min(memoire, banque[situation].length - 1))
}

const RE_EMPLACEMENT = /\{(\w+)\}/g

function variablesDuModele(modele: string): NomVariable[] {
  return [...modele.matchAll(RE_EMPLACEMENT)].map((m) => m[1] as NomVariable)
}

/** Aplatit un texte libre en une ligne sans caractère invisible : le canal le refuserait. */
function aplatir(texte: string): string {
  return texte
    .replace(/[\p{Cc}\p{Cf}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Coupe à `max` caractères, de préférence à un mot, avec une ellipse. */
function couper(texte: string, max: number): string {
  const lettres = [...texte]
  if (lettres.length <= max) return texte
  const net = lettres.slice(0, Math.max(1, max - 1)).join('')
  const dernierEspace = net.lastIndexOf(' ')
  const base = dernierEspace > net.length * 0.5 ? net.slice(0, dernierEspace) : net
  return `${base.replace(/[\s,;:.]+$/u, '')}…`
}

/** Résume un texte en une ou deux phrases courtes, sans la mise en forme Markdown : ce que
 *  l'on voit d'une question ou d'une réponse dans le canal. Pas d'IA : on garde les premières
 *  phrases qui tiennent dans `max` caractères. */
export function resumer(texte: string, max: number): string {
  const brut = texte
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*(?:[-*+]|\d+[.)])\s+/gm, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*_`>]/g, '')
  const net = aplatir(brut)
  if (net === '') return ''
  const phrases = net.split(/(?<=[.!?…])\s+/u)
  let resume = ''
  for (const phrase of phrases.slice(0, 2)) {
    const suite = resume === '' ? phrase : `${resume} ${phrase}`
    if ([...suite].length > max) break
    resume = suite
  }
  return resume === '' ? couper(phrases[0] ?? net, max) : resume
}

/** Une durée en millisecondes, lisible : « moins d’une minute », « 12 min », « 1 h 05 ». */
export function dureeLisible(ms: number): string | undefined {
  if (!Number.isFinite(ms) || ms < 0) return undefined
  const minutes = Math.floor(ms / 60_000)
  if (minutes < 1) return 'moins d’une minute'
  if (minutes < 60) return `${minutes} min`
  const heures = Math.floor(minutes / 60)
  const reste = minutes % 60
  return reste === 0 ? `${heures} h` : `${heures} h ${String(reste).padStart(2, '0')}`
}

/** « 1 collègue », « 3 collègues » ; rien pour zéro. */
export function collegues(nombre: number): string | undefined {
  if (!Number.isInteger(nombre) || nombre < 1) return undefined
  return nombre === 1 ? '1 collègue' : `${nombre} collègues`
}

/** Un tirage au sort, injectable pour les tests : un nombre dans [0, 1[. */
export type Aleatoire = () => number

export interface BanqueCanal {
  /** La phrase de la situation pour un agent de ce métier (`null` : phrases communes seules),
   *  emplacements remplis, ou `null` si aucun modèle ne peut l'être. */
  dire(
    cle: string,
    situation: SituationCanal,
    variables: VariablesPhrase,
    metier?: MetierCanal | null
  ): string | null
}

export interface OptionsBanque {
  aleatoire?: Aleatoire
  /** Phrases retenues par projet et par situation (moins si la situation en a peu). */
  memoire?: number
  modeles?: Banque
  /** Mémoire relue au démarrage. */
  recents?: MemoireCanal
  /** Appelé après chaque phrase dite, avec la mémoire à jour (à enregistrer). */
  apresTirage?: (recents: MemoireCanal) => void
}

/** Banque avec mémoire : une phrase déjà dite pour cette clé (un projet) et cette situation ne
 *  revient pas avant que `memoire` autres soient passées (moins si les phrases possibles sont
 *  moins nombreuses). */
export function creerBanqueCanal(options: OptionsBanque = {}): BanqueCanal {
  const {
    aleatoire = Math.random,
    memoire = MEMOIRE_CANAL,
    modeles = BANQUE_CANAL,
    apresTirage
  } = options
  const recents: MemoireCanal = structuredClone(options.recents ?? {})

  return {
    dire(cle, situation, variables, metier = null) {
      const valeurs = preparer(variables)
      const possibles = modeles[situation]
        .filter((entree) => pourCeMetier(entree, metier))
        .map(texteDeLEntree)
        .filter((modele) => variablesDuModele(modele).every((nom) => valeurs[nom] !== undefined))
      if (possibles.length === 0) return null

      const parSituation = (recents[cle] ??= {})
      const deja = parSituation[situation] ?? []
      // Les dernières phrases dites sont écartées, pas plus que ce qui laisse un choix.
      const ecartees = deja.slice(deja.length - Math.min(deja.length, possibles.length - 1))
      const tirage = possibles.filter((modele) => !ecartees.includes(modele))
      const choix = tirage[Math.min(tirage.length - 1, Math.floor(aleatoire() * tirage.length))]

      parSituation[situation] = [...deja.filter((m) => m !== choix), choix].slice(
        -tailleMemoire(modeles, situation, memoire)
      )
      apresTirage?.(recents)
      return remplir(choix, valeurs)
    }
  }
}

type Valeurs = Partial<Record<NomVariable, string>>

function preparer(variables: VariablesPhrase): Valeurs {
  const valeurs: Valeurs = {}
  for (const [nom, valeur] of Object.entries(variables) as [NomVariable, string | undefined][]) {
    if (typeof valeur !== 'string') continue
    if (LONGUES.has(nom)) {
      // Un texte long garde ses sauts de ligne : `resumer` s'en sert pour lire le Markdown.
      const net = valeur.trim()
      if (resumer(net, TEXTE_MAX) !== '') valeurs[nom] = net
    } else {
      const net = aplatir(valeur)
      if (net !== '') valeurs[nom] = net
    }
  }
  return valeurs
}

/** Remplit les emplacements dans les `TEXTE_MAX` caractères du canal : les prénoms et nombres
 *  d'abord, puis les titres (`TITRE_MAX` au plus, en laissant de la place à un texte long), puis
 *  les textes longs, résumés à ce qui reste. */
function remplir(modele: string, valeurs: Valeurs): string {
  const noms = variablesDuModele(modele)
  const libres = noms.filter((nom) => LIBRES.has(nom)).length
  const longues = noms.filter((nom) => LONGUES.has(nom)).length
  const longueur = (texte: string): number => [...texte].length

  const fixe = longueur(substituer(modele, valeurs, null, null))
  const placeTitres = TEXTE_MAX - fixe - (longues > 0 ? PLACE_LONGUE_MIN : 0)
  const maxLibre =
    libres === 0 ? null : Math.max(2, Math.min(TITRE_MAX, Math.floor(placeTitres / libres)))
  const avecTitres = longueur(substituer(modele, valeurs, maxLibre, null))
  const maxLongue =
    longues === 0 ? null : Math.max(2, Math.floor((TEXTE_MAX - avecTitres) / longues))
  return substituer(modele, valeurs, maxLibre, maxLongue).trim()
}

/** `null` pour une limite : l'emplacement est laissé vide (mesure de la place restante). */
function substituer(
  modele: string,
  valeurs: Valeurs,
  maxLibre: number | null,
  maxLongue: number | null
): string {
  return modele.replace(RE_EMPLACEMENT, (_, nom: NomVariable) => {
    const valeur = valeurs[nom] ?? ''
    if (LIBRES.has(nom)) return maxLibre === null ? '' : couper(valeur, maxLibre)
    if (LONGUES.has(nom)) return maxLongue === null ? '' : resumer(valeur, maxLongue)
    return valeur
  })
}
