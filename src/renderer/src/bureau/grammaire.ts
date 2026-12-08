// Le moteur des répliques du bureau : des gabarits à emplacements, un vocabulaire par métier, un
// ton selon le lieu, des scènes de deux à quatre répliques, et une mémoire qui évite de rejouer
// la même phrase. Aucun contenu ici (voir `repliques.ts` et `vocabulaire.ts`), aucun appel à
// Claude, rien d'écrit sur disque : la mémoire est une valeur que l'appelant garde (dans le
// monde de la simulation) et le hasard est injecté, donc tout se teste avec une graine.
import type { GenrePlace } from './plan'
import { vocabulairePour } from './vocabulaire'

/** Un nombre au hasard dans [0, 1[. `Math.random` en vrai, `creerAlea(graine)` en test. */
export type Alea = () => number

/** Générateur à graine (mulberry32) : la même graine redonne la même suite. */
export function creerAlea(graine: number): Alea {
  let etat = graine >>> 0
  return () => {
    etat = (etat + 0x6d2b79f5) >>> 0
    let t = etat
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Une graine tirée d'un texte (FNV-1a) : un même échange redit toujours la même phrase. */
export function graineDepuis(texte: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < texte.length; i++) {
    h ^= texte.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

function tirer<T>(liste: readonly T[], alea: Alea): T {
  return liste[Math.min(liste.length - 1, Math.floor(alea() * liste.length))]
}

// ---------- Moment, métier, ton ----------

export type Moment = 'matin' | 'midi' | 'apres-midi' | 'soir'

/** Le moment de la journée d'après l'heure (0 à 23,99). */
export function momentDe(heure: number): Moment {
  if (heure >= 6 && heure < 11) return 'matin'
  if (heure >= 11 && heure < 14) return 'midi'
  if (heure >= 14 && heure < 18) return 'apres-midi'
  return 'soir'
}

const MOMENT_DIT: Record<Moment, string> = {
  matin: 'ce matin',
  midi: 'ce midi',
  'apres-midi': 'cet après-midi',
  soir: 'ce soir'
}

export const METIERS = [
  'dotnet',
  'react',
  'sql',
  'test',
  'securite',
  'redaction',
  'design',
  'reflexion',
  'chef',
  'general'
] as const
export type Metier = (typeof METIERS)[number]

/** Le ton d'une réplique tient au lieu : à la cuisine on se plaint du café, en pause on rêve, au
 *  poste d'un collègue on demande un service, en réunion on cadre. */
export type Ton = 'cuisine' | 'pause' | 'poste' | 'reunion'

export function tonDe(genre: GenrePlace): Ton {
  switch (genre) {
    case 'cafe':
    case 'frigo':
      return 'cuisine'
    case 'visite':
    case 'visite_patron':
    case 'poste':
      return 'poste'
    case 'reunion':
    case 'reunion_debout':
      return 'reunion'
    default:
      return 'pause'
  }
}

/** Le lieu tel qu'on le dit dans une phrase (« à la fenêtre »). */
export function lieuDit(genre: GenrePlace): string {
  switch (genre) {
    case 'cafe':
      return 'à la machine à café'
    case 'frigo':
      return 'devant le frigo'
    case 'fontaine':
      return 'à la fontaine'
    case 'fenetre':
      return 'à la fenêtre'
    case 'bibliotheque':
      return 'à la bibliothèque'
    case 'detente':
    case 'detente_debout':
      return 'dans le coin détente'
    case 'visite':
      return 'à ton poste'
    case 'reunion':
    case 'reunion_debout':
      return 'en salle de réunion'
    default:
      return 'ici'
  }
}

// ---------- Vocabulaire ----------

/** Un nom avec ses articles, pour que « de {objet} » donne « du composant » ou « de l’API ». */
export interface Nom {
  le: string
  un: string
  de: string
  a: string
}

/** Ce dont parle un agent selon son métier : tout est au singulier, pour que les accords des
 *  gabarits tiennent quel que soit le mot tiré. */
export interface Vocabulaire {
  objets: readonly Nom[]
  /** Verbes à l'infinitif, avec leur complément : « relire une requête ». */
  taches: readonly string[]
  /** Groupes nominaux indéfinis, sans accord à porter : « un index manquant ». */
  soucis: readonly string[]
}

/** Le sujet d'une scène : tiré une fois dans le vocabulaire de celui qui ouvre. */
export interface Sujet {
  objet: Nom
  tache: string
  souci: string
}

export function tirerSujet(vocabulaire: Vocabulaire, alea: Alea): Sujet {
  return {
    objet: tirer(vocabulaire.objets, alea),
    tache: tirer(vocabulaire.taches, alea),
    souci: tirer(vocabulaire.soucis, alea)
  }
}

// ---------- Gabarits ----------

/** Ce que dit une réplique : une question appelle une réponse, un constat ou une plainte une
 *  réaction, une idée un accord. Une relance dit après quels types elle a du sens. */
export type TypeReplique = 'question' | 'constat' | 'plainte' | 'idee'

/** Une phrase à trous. Les emplacements : `{prenom}` (celui à qui l'on parle), `{lieu}`,
 *  `{moment}` (« ce matin »), `{objet}`, `{unobjet}`, `{deobjet}`, `{aobjet}`, `{tache}`,
 *  `{souci}` (le sujet de la scène) et `{titre}` (celui de la mission). Une majuscule à
 *  l'initiale (`{Moment}`) met le résultat en majuscule. Le texte du gabarit lui sert
 *  d'identifiant : il est unique. */
export interface Gabarit {
  texte: string
  tons?: readonly Ton[]
  lieux?: readonly GenrePlace[]
  metiers?: readonly Metier[]
  moments?: readonly Moment[]
  /** Type de ce qu'on dit en ouvrant une scène. */
  type?: TypeReplique
  /** Types d'ouverture ou de relance après lesquels cette relance a du sens. */
  suit?: readonly TypeReplique[]
  /** Qui peut le dire : 0 celui qui ouvre, 1 celui qui répond ; les deux si absent. */
  par?: 0 | 1
}

export interface Contexte {
  /** Prénom de l'interlocuteur ; absent quand on parle seul. */
  prenom?: string
  lieu?: string
  moment: Moment
  sujet: Sujet
  titre?: string
}

const EMPLACEMENT = /\{(\w+)\}/g

function majuscule(texte: string): string {
  return texte.charAt(0).toUpperCase() + texte.slice(1)
}

/** Remplit les emplacements en une seule passe : un titre de mission qui contiendrait une
 *  accolade ne serait pas relu comme un emplacement. Un emplacement inconnu reste tel quel. */
export function remplir(texte: string, contexte: Contexte): string {
  return texte.replace(EMPLACEMENT, (brut, nom: string) => {
    const cle = nom.charAt(0).toLowerCase() + nom.slice(1)
    const valeur = valeurDe(cle, contexte)
    if (valeur === undefined) return brut
    return nom !== cle ? majuscule(valeur) : valeur
  })
}

function valeurDe(cle: string, c: Contexte): string | undefined {
  switch (cle) {
    case 'prenom':
      return c.prenom
    case 'lieu':
      return c.lieu
    case 'titre':
      return c.titre
    case 'moment':
      return MOMENT_DIT[c.moment]
    case 'objet':
      return c.sujet.objet.le
    case 'unobjet':
      return c.sujet.objet.un
    case 'deobjet':
      return c.sujet.objet.de
    case 'aobjet':
      return c.sujet.objet.a
    case 'tache':
      return c.sujet.tache
    case 'souci':
      return c.sujet.souci
    default:
      return undefined
  }
}

/** Les emplacements d'un gabarit, sans la majuscule : sert à vérifier qu'ils sont tous connus. */
export function emplacementsDe(texte: string): string[] {
  return [...texte.matchAll(EMPLACEMENT)].map((m) => m[1].charAt(0).toLowerCase() + m[1].slice(1))
}

// ---------- Mémoire anti-répétition ----------

/** On n'écarte pas que la même phrase : 20 derniers gabarits joués dans tout le bureau, et les
 *  5 derniers de chaque agent. */
export const FENETRE_BUREAU = 20
export const FENETRE_AGENT = 5

export interface Memoire {
  /** Les gabarits joués dans le bureau, le plus ancien en premier. */
  bureau: readonly string[]
  parAgent: Readonly<Record<string, readonly string[]>>
}

export function memoireVide(): Memoire {
  return { bureau: [], parAgent: {} }
}

/** Retient qu'un agent vient de jouer ce gabarit. Rend une nouvelle mémoire. */
export function retenir(memoire: Memoire, agentId: string, cle: string): Memoire {
  return {
    bureau: [...memoire.bureau, cle].slice(-FENETRE_BUREAU),
    parAgent: {
      ...memoire.parAgent,
      [agentId]: [...(memoire.parAgent[agentId] ?? []), cle].slice(-FENETRE_AGENT)
    }
  }
}

function recent(memoire: Memoire, agentId: string, cle: string): boolean {
  return memoire.bureau.includes(cle) || (memoire.parAgent[agentId] ?? []).includes(cle)
}

// ---------- Tirage ----------

interface Filtre {
  ton: Ton
  lieu: GenrePlace
  metier: Metier
  moment: Moment
  /** Y a-t-il quelqu'un à qui dire un prénom ? */
  prenom: boolean
  titre: boolean
  /** Le type de ce à quoi l'on répond. */
  apres?: TypeReplique
  par?: 0 | 1
  /** Seul : pas de question ni de relance, personne n'est là pour répondre. */
  seul?: boolean
}

function compatible(g: Gabarit, f: Filtre): boolean {
  if (g.tons && !g.tons.includes(f.ton)) return false
  if (g.lieux && !g.lieux.includes(f.lieu)) return false
  if (g.metiers && !g.metiers.includes(f.metier)) return false
  if (g.moments && !g.moments.includes(f.moment)) return false
  if (g.par !== undefined && f.par !== undefined && g.par !== f.par) return false
  if (f.apres && g.suit && !g.suit.includes(f.apres)) return false
  if (f.seul && g.type !== 'constat' && g.type !== 'plainte') return false
  if (!f.prenom && g.texte.includes('{prenom}')) return false
  if (!f.titre && g.texte.includes('{titre}')) return false
  return true
}

/** Un participant : qui parle, comment on l'appelle, et de quoi son métier le fait parler. */
export interface Participant {
  id: string
  prenom: string
  metier: Metier
}

export interface DemandeScene {
  /** Le genre de place où se tient la scène. */
  lieu: GenrePlace
  /** Celui qui ouvre : le sujet de la scène vient de son métier. */
  a: Participant
  /** Celui qui répond ; `null` quand on parle seul. */
  b: Participant | null
  /** L'heure de la journée, de 0 à 23,99. */
  heure: number
}

export interface Replique {
  /** Qui parle : 0 celui qui ouvre, 1 celui qui répond. */
  locuteur: 0 | 1
  texte: string
  /** Le gabarit joué, tel que la mémoire le retient. */
  cle: string
}

export interface Reservoir {
  ouvertures: readonly Gabarit[]
  relances: readonly Gabarit[]
  suites: readonly Gabarit[]
  chutes: readonly Gabarit[]
}

/** Longueur d'une scène à deux : 2 (ouverture, relance), 3 (+ chute de celui qui ouvre) ou
 *  4 (ouverture, relance, suite, chute de celui qui a répondu). */
function longueurDeScene(alea: Alea): 2 | 3 | 4 {
  const t = alea()
  return t < 0.25 ? 2 : t < 0.7 ? 3 : 4
}

/** Joue une scène : tire les répliques, les remplit, et les retient dans la mémoire. Seul, on ne
 *  dit qu'une remarque. Rend moins de répliques que prévu quand le fonds s'épuise, jamais une
 *  phrase que la mémoire écarte. */
export function jouerScene(
  reservoir: Reservoir,
  demande: DemandeScene,
  memoire: Memoire,
  alea: Alea
): { repliques: Replique[]; memoire: Memoire } {
  const { a, b } = demande
  const moment = momentDe(demande.heure)
  const sujet = tirerSujet(vocabulairePour(a.metier), alea)
  const repliques: Replique[] = []
  let retenu = memoire

  /** Tire dans le fonds ce que `locuteur` peut dire ; rien si tout est écarté. */
  const ajouter = (
    fonds: readonly Gabarit[],
    locuteur: 0 | 1,
    apres?: TypeReplique,
    seul = false
  ): Gabarit | null => {
    const parleur = locuteur === 0 ? a : b
    const autre = locuteur === 0 ? b : a
    if (!parleur) return null
    const filtre: Filtre = {
      ton: tonDe(demande.lieu),
      lieu: demande.lieu,
      metier: parleur.metier,
      moment,
      prenom: autre !== null,
      titre: false,
      apres,
      par: locuteur,
      seul
    }
    let libres = fonds.filter((g) => compatible(g, filtre) && !recent(retenu, parleur.id, g.texte))
    // Aucune relance faite pour ce type : une relance neutre vaut mieux que le silence.
    if (libres.length === 0 && apres !== undefined) {
      libres = fonds.filter(
        (g) =>
          compatible(g, { ...filtre, apres: undefined }) && !recent(retenu, parleur.id, g.texte)
      )
    }
    if (libres.length === 0) return null
    const g = tirer(libres, alea)
    const contexte: Contexte = {
      prenom: autre?.prenom,
      lieu: lieuDit(demande.lieu),
      moment,
      sujet
    }
    repliques.push({ locuteur, texte: remplir(g.texte, contexte), cle: g.texte })
    retenu = retenir(retenu, parleur.id, g.texte)
    return g
  }

  const ouverture = ajouter(reservoir.ouvertures, 0, undefined, b === null)
  if (!ouverture || b === null) return { repliques, memoire: retenu }
  const relance = ajouter(reservoir.relances, 1, ouverture.type)
  if (!relance) return { repliques, memoire: retenu }
  const longueur = longueurDeScene(alea)
  if (longueur === 3) ajouter(reservoir.chutes, 0)
  if (longueur === 4) {
    ajouter(reservoir.suites, 0)
    ajouter(reservoir.chutes, 1)
  }
  return { repliques, memoire: retenu }
}

/** Une phrase isolée tirée d'un fonds (confier une mission, la rendre…), sans mémoire : le
 *  hasard vient de l'appelant, qui le fixe par une graine quand la phrase doit se retrouver à
 *  l'identique. */
export function phrase(
  fonds: readonly Gabarit[],
  parleur: Participant,
  contexte: { prenom?: string; titre?: string; heure: number },
  alea: Alea
): { texte: string; cle: string } {
  const moment = momentDe(contexte.heure)
  const filtre: Filtre = {
    ton: 'poste',
    lieu: 'visite',
    metier: parleur.metier,
    moment,
    prenom: contexte.prenom !== undefined,
    titre: contexte.titre !== undefined
  }
  const possibles = fonds.filter((g) => compatible(g, filtre))
  const g = tirer(possibles.length > 0 ? possibles : fonds, alea)
  const sujet = tirerSujet(vocabulairePour(parleur.metier), alea)
  return {
    texte: remplir(g.texte, {
      prenom: contexte.prenom,
      titre: contexte.titre,
      lieu: lieuDit('visite'),
      moment,
      sujet
    }),
    cle: g.texte
  }
}
