// Le moteur des répliques du bureau : des gabarits à emplacements, un vocabulaire par métier, un
// ton selon le lieu, des scènes de deux à quatre répliques, et une mémoire qui évite de rejouer
// la même phrase. Aucun contenu ici (voir `repliques.ts` et `vocabulaire.ts`), aucun appel à
// Claude, rien d'écrit sur disque : la mémoire est une valeur que l'appelant garde (dans le
// monde de la simulation) et le hasard est injecté, donc tout se teste avec une graine.
import type { Metier } from '@shared/metiers'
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

export { METIERS, type Metier } from '@shared/metiers'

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
export type TypeReplique = 'question' | 'constat' | 'plainte' | 'idee' | 'blague'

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
  /** Une blague, ou la réaction à une blague : compte dans la part d'humour du bureau. */
  humour?: boolean
}

export interface Contexte {
  /** Prénom de l'interlocuteur ; absent quand on parle seul. */
  prenom?: string
  lieu?: string
  moment: Moment
  sujet: Sujet
  titre?: string
  /** Prénoms des participants d'une scène de groupe, par rôle : `{p0}`, `{p1}`… */
  prenoms?: readonly string[]
  /** Échanges à fait réel : le collègue dont on parle (`{qui}`) et un nombre en lettres
   *  (`{nombre}`). */
  qui?: string
  nombre?: string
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
    case 'qui':
      return c.qui
    case 'nombre':
      return c.nombre
    default: {
      const rang = /^p(\d)$/.exec(cle)
      return rang ? c.prenoms?.[Number(rang[1])] : undefined
    }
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

/** Les faits réels déjà racontés (une mission livrée, un échec…) : chacun ne se raconte qu'une
 *  fois, tant qu'il reste dans les 50 derniers. */
export const FENETRE_FAITS = 50

export interface Memoire {
  /** Les gabarits joués dans le bureau, le plus ancien en premier. */
  bureau: readonly string[]
  parAgent: Readonly<Record<string, readonly string[]>>
  /** Les faits réels déjà racontés, par clé (`livree:<mission>`…). */
  faits?: readonly string[]
}

export function memoireVide(): Memoire {
  return { bureau: [], parAgent: {} }
}

/** Retient qu'un fait réel vient d'être raconté. */
export function retenirFait(memoire: Memoire, cle: string): Memoire {
  return { ...memoire, faits: [...(memoire.faits ?? []), cle].slice(-FENETRE_FAITS) }
}

/** Retient qu'un agent vient de jouer ce gabarit. Rend une nouvelle mémoire. */
export function retenir(memoire: Memoire, agentId: string, cle: string): Memoire {
  return {
    ...memoire,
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
  if (f.seul && g.type !== 'constat' && g.type !== 'plainte' && g.type !== 'blague') return false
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
  /** Ce qui est vrai dans le bureau à cet instant : seuls ces faits se racontent. */
  faits?: Faits
}

// ---------- Faits réels ----------

/** Les sortes de faits qu'un échange peut citer. */
export type Fait = 'livree' | 'occupes' | 'accord' | 'echec'

/** Ce que le bureau sait de vrai à cet instant, d'après l'état de l'équipe et des missions.
 *  Rien d'autre ne se raconte : un échange à fait réel ne sort que si son fait est là. */
export interface Faits {
  /** Missions livrées depuis moins de 20 minutes : qui l'a livrée, et son titre. */
  livrees?: readonly { id: string; agentId: string; titre: string }[]
  /** Les agents occupés (au travail, en réunion, en attente d'accord). */
  occupes?: readonly string[]
  /** Les agents qui attendent un accord. */
  attentes?: readonly { agentId: string; prenom: string }[]
  /** Missions échouées depuis moins de 20 minutes : l'agent et son prénom. */
  echecs?: readonly { id: string; agentId: string; prenom: string }[]
}

/** Un échange qui cite un fait réel. Rôle 0 ouvre ; pour une mission livrée, c'est celui qui
 *  l'a livrée. Une ligne peut avoir plusieurs variantes, l'une est tirée. Emplacements :
 *  `{titre}` (raccourci), `{qui}` (le collègue dont on parle), `{nombre}` (en lettres). */
export interface SceneFait {
  id: string
  fait: Fait
  lignes: readonly { role: 0 | 1; textes: readonly string[] }[]
}

/** Un titre de mission trop long pour une bulle est coupé à un mot, suivi de « … ». */
export const LONGUEUR_TITRE_BULLE = 40

export function raccourcirTitre(titre: string, longueur = LONGUEUR_TITRE_BULLE): string {
  const net = titre.replace(/\s+/g, ' ').trim()
  if (net.length <= longueur) return net
  const coupe = net.slice(0, longueur)
  const espace = coupe.lastIndexOf(' ')
  const debut = espace > longueur / 2 ? coupe.slice(0, espace) : coupe
  return `${debut.replace(/[\s,;:.\-–—(]+$/, '')}…`
}

const NOMBRES = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf']
const NOMBRES_SUITE = ['dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize']

/** Un nombre en lettres jusqu'à seize, en chiffres au-delà. */
export function nombreEnLettres(n: number): string {
  if (n >= 0 && n < 10) return NOMBRES[n]
  if (n >= 10 && n <= 16) return NOMBRES_SUITE[n - 10]
  return String(n)
}

/** Une scène à fait réel prête à jouer : qui tient le rôle 0, et de quoi remplir. */
interface FaitLie {
  scene: SceneFait
  /** 0 : `a` ouvre ; 1 : `b` ouvre (c'est lui qui a livré). */
  ouvreur: 0 | 1
  cleFait: string
  contexte: Pick<Contexte, 'titre' | 'qui' | 'nombre'>
}

/** Les scènes à fait réel jouables entre `a` et `b` : le fait est vrai, il n'a pas déjà été
 *  raconté, et aucune ligne n'est récente. Ne tire rien au hasard. */
function faitsJouables(
  fonds: readonly SceneFait[],
  a: Participant,
  b: Participant,
  faits: Faits,
  memoire: Memoire
): FaitLie[] {
  const dits = new Set(memoire.faits ?? [])
  const presents = new Set([a.id, b.id])
  const liens: FaitLie[] = []
  for (const scene of fonds) {
    const ajouter = (lien: Omit<FaitLie, 'scene'>): void => {
      if (dits.has(lien.cleFait)) return
      const qui = [a, b]
      const neuve = scene.lignes.every((l, i) => {
        const parleur = qui[l.role === 0 ? lien.ouvreur : 1 - lien.ouvreur]
        return !recent(memoire, parleur.id, `${scene.id}#${i}`)
      })
      if (neuve) liens.push({ scene, ...lien })
    }
    switch (scene.fait) {
      case 'livree':
        for (const l of faits.livrees ?? []) {
          if (!presents.has(l.agentId)) continue
          ajouter({
            ouvreur: l.agentId === a.id ? 0 : 1,
            cleFait: `livree:${l.id}`,
            contexte: { titre: raccourcirTitre(l.titre) }
          })
        }
        break
      case 'occupes': {
        const occupes = (faits.occupes ?? []).filter((id) => !presents.has(id))
        if (occupes.length < 2) break
        ajouter({
          ouvreur: 0,
          cleFait: `occupes:${[...occupes].sort().join(',')}`,
          contexte: { nombre: nombreEnLettres(occupes.length) }
        })
        break
      }
      case 'accord':
        for (const l of faits.attentes ?? []) {
          if (presents.has(l.agentId) || !l.prenom) continue
          ajouter({ ouvreur: 0, cleFait: `accord:${l.agentId}`, contexte: { qui: l.prenom } })
        }
        break
      case 'echec':
        for (const l of faits.echecs ?? []) {
          if (presents.has(l.agentId) || !l.prenom) continue
          ajouter({ ouvreur: 0, cleFait: `echec:${l.id}`, contexte: { qui: l.prenom } })
        }
        break
    }
  }
  return liens
}

/** Quand un fait réel peut se raconter, la part des scènes à deux qui le racontent. */
export const PART_FAIT_REEL = 0.35

/** Joue une scène à fait réel entre `a` et `b`, si un fait le permet et que le hasard le veut.
 *  Le hasard n'est consulté que s'il y a un fait à raconter : sans fait, rien ne change. */
function jouerFait(
  reservoir: Reservoir,
  demande: DemandeScene & { b: Participant },
  memoire: Memoire,
  alea: Alea
): { repliques: Replique[]; memoire: Memoire } | null {
  if (!demande.faits || !reservoir.scenesFaits) return null
  const { a, b } = demande
  const liens = faitsJouables(reservoir.scenesFaits, a, b, demande.faits, memoire)
  if (liens.length === 0 || alea() >= PART_FAIT_REEL) return null
  const lien = tirer(liens, alea)
  const moment = momentDe(demande.heure)
  const sujet = tirerSujet(vocabulairePour(a.metier), alea)
  let retenu = retenirFait(memoire, lien.cleFait)
  const repliques: Replique[] = lien.scene.lignes.map((l, i) => {
    const locuteur = (l.role === 0 ? lien.ouvreur : 1 - lien.ouvreur) as 0 | 1
    const parleur = locuteur === 0 ? a : b
    const autre = locuteur === 0 ? b : a
    const cle = `${lien.scene.id}#${i}`
    retenu = retenir(retenu, parleur.id, cle)
    return {
      locuteur,
      texte: remplir(tirer(l.textes, alea), {
        prenom: autre.prenom,
        lieu: lieuDit(demande.lieu),
        moment,
        sujet,
        ...lien.contexte
      }),
      cle,
      humour: false
    }
  })
  return { repliques, memoire: retenu }
}

export interface Replique {
  /** Qui parle : 0 celui qui ouvre, 1 celui qui répond. */
  locuteur: 0 | 1
  texte: string
  /** Le gabarit (ou la ligne de scène) joué, tel que la mémoire le retient. */
  cle: string
  /** La réplique fait partie d'un échange comique. */
  humour?: boolean
}

/** Une scène écrite en entier : toutes les répliques vont ensemble, la réponse suit le contenu de
 *  ce qui vient d'être dit. Un rôle est une place dans la scène (0 ouvre, 1 répond, 2 et 3 pour un
 *  groupe). Les emplacements permis : `{prenom}` (l'interlocuteur, à deux), `{p0}` à `{p3}` (le
 *  prénom de chaque rôle), `{moment}` et `{lieu}`. */
export interface SceneEcrite {
  /** Unique dans son fonds ; la mémoire retient `id#rang` pour chaque ligne. */
  id: string
  humour: boolean
  tons?: readonly Ton[]
  lieux?: readonly GenrePlace[]
  moments?: readonly Moment[]
  /** Métiers acceptés par rôle (le rang est le rôle) ; un trou, ou rien, accepte tout le monde. */
  roles?: readonly (readonly Metier[] | undefined)[]
  lignes: readonly { role: number; texte: string }[]
}

export interface Reservoir {
  ouvertures: readonly Gabarit[]
  relances: readonly Gabarit[]
  suites: readonly Gabarit[]
  chutes: readonly Gabarit[]
  /** Blagues à dire en ouvrant, seul ou à deux (type `blague`). */
  blagues?: readonly Gabarit[]
  /** Réactions à une blague : rire, soupir, contre-blague (suivent le type `blague`). */
  reactions?: readonly Gabarit[]
  /** Scènes à deux écrites en entier. */
  scenes?: readonly SceneEcrite[]
  /** Scènes à plusieurs (3 ou 4 rôles) pour la machine à café ou la réunion. */
  scenesGroupe?: readonly SceneEcrite[]
  /** Mots en l'air, dits seul pendant une pause, en une seule bulle. */
  murmures?: readonly Gabarit[]
  /** Échanges à deux qui citent un fait réel du bureau. */
  scenesFaits?: readonly SceneFait[]
}

/** Parts de chaque sorte de scène (réglées pour qu'environ une réplique sur trois soit drôle). */
export const PART_SCENE_ECRITE = 0.4
export const PART_BLAGUE_A_DEUX = 0.12
export const PART_BLAGUE_SEUL = 0.3
/** Seul, la part des pauses où l'on ne lâche qu'un mot en l'air (« hmm », « ☕ »). */
export const PART_MURMURE = 0.15
/** Quand une scène écrite se joue : la part de celles qui sont drôles, si les deux sortes existent. */
export const PART_SCENE_DROLE = 0.4

/** Longueur d'une scène à deux : 2 (ouverture, relance), 3 (+ chute de celui qui ouvre) ou
 *  4 (ouverture, relance, suite, chute de celui qui a répondu). */
function longueurDeScene(alea: Alea): 2 | 3 | 4 {
  const t = alea()
  return t < 0.25 ? 2 : t < 0.7 ? 3 : 4
}

/** Les scènes écrites qui vont avec le lieu et le moment, et qui tiennent à `nombre` participants
 *  (métiers et mémoire se jugent ensuite, sur les vrais parleurs). */
function scenesDuLieu(
  fonds: readonly SceneEcrite[],
  demande: { lieu: GenrePlace; moment: Moment },
  nombre: number
): SceneEcrite[] {
  const ton = tonDe(demande.lieu)
  return fonds.filter((s) => {
    if (s.tons && !s.tons.includes(ton)) return false
    if (s.lieux && !s.lieux.includes(demande.lieu)) return false
    if (s.moments && !s.moments.includes(demande.moment)) return false
    return nombreDeRoles(s) <= nombre
  })
}

/** Aucune ligne de la scène n'est dans la mémoire, `qui` donnant le parleur de chaque rôle. */
function sceneNeuve(s: SceneEcrite, qui: readonly Participant[], memoire: Memoire): boolean {
  return s.lignes.every((l, i) => !recent(memoire, qui[l.role].id, `${s.id}#${i}`))
}

function melanger<T>(liste: readonly T[], alea: Alea): T[] {
  const copie = [...liste]
  for (let i = copie.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(alea() * (i + 1)))
    ;[copie[i], copie[j]] = [copie[j], copie[i]]
  }
  return copie
}

function nombreDeRoles(s: SceneEcrite): number {
  return Math.max(...s.lignes.map((l) => l.role)) + 1
}

/** Choisit une scène : parmi les drôles ou les autres, selon `PART_SCENE_DROLE`, et l'autre sorte
 *  quand la première manque. */
function choisirScene(possibles: readonly SceneEcrite[], alea: Alea): SceneEcrite | null {
  if (possibles.length === 0) return null
  const droles = possibles.filter((s) => s.humour)
  const autres = possibles.filter((s) => !s.humour)
  const veutDrole = alea() < PART_SCENE_DROLE
  const fonds = (veutDrole ? droles : autres).length > 0 ? (veutDrole ? droles : autres) : possibles
  return tirer(fonds, alea)
}

/** Distribue les rôles d'une scène de groupe aux participants : chacun un seul rôle, selon son
 *  métier. Essaie plusieurs ordres, rend `null` si aucune distribution ne tient. */
function distribuer(
  s: SceneEcrite,
  participants: readonly Participant[],
  alea: Alea
): Participant[] | null {
  const n = nombreDeRoles(s)
  const pris: Participant[] = []
  const place = (role: number): boolean => {
    if (role === n) return true
    const acceptes = s.roles?.[role]
    const candidats = participants.filter(
      (p) => !pris.includes(p) && (acceptes === undefined || acceptes.includes(p.metier))
    )
    // Un ordre au hasard : c'est lui qui varie les distributions d'une fois sur l'autre.
    for (const p of melanger(candidats, alea)) {
      pris.push(p)
      if (place(role + 1)) return true
      pris.pop()
    }
    return false
  }
  return place(0) ? pris : null
}

function metiersAcceptent(s: SceneEcrite, qui: readonly Participant[]): boolean {
  return qui.every((p, role) => {
    const acceptes = s.roles?.[role]
    return acceptes === undefined || acceptes.includes(p.metier)
  })
}

/** Joue une scène : tire les répliques, les remplit, et les retient dans la mémoire. Seul, on ne
 *  dit qu'une remarque. Rend moins de répliques que prévu quand le fonds s'épuise, jamais une
 *  phrase que la mémoire écarte. Environ une fois sur trois, la scène est drôle : une scène écrite
 *  en entier (la réponse suit ce qui vient d'être dit), ou une blague et sa réaction. */
export function jouerScene(
  reservoir: Reservoir,
  demande: DemandeScene,
  memoire: Memoire,
  alea: Alea
): { repliques: Replique[]; memoire: Memoire } {
  const { a, b } = demande
  // Un fait réel du bureau, quand il y en a un à raconter : il passe avant le reste.
  if (b !== null) {
    const fait = jouerFait(reservoir, { ...demande, b }, memoire, alea)
    if (fait) return fait
  }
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
    // Aucune relance faite pour ce type : une relance neutre vaut mieux que le silence (sauf la
    // réaction à une blague, qui ne va qu'après une blague).
    if (libres.length === 0 && apres !== undefined) {
      libres = fonds.filter(
        (g) =>
          !g.suit?.includes('blague') &&
          compatible(g, { ...filtre, apres: undefined }) &&
          !recent(retenu, parleur.id, g.texte)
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
    repliques.push({
      locuteur,
      texte: remplir(g.texte, contexte),
      cle: g.texte,
      humour: g.humour === true
    })
    retenu = retenir(retenu, parleur.id, g.texte)
    return g
  }

  const choix = alea()

  // Seul : une blague, parfois, ou un mot en l'air ; sinon une remarque.
  if (b === null) {
    if (choix < PART_BLAGUE_SEUL && reservoir.blagues) {
      if (ajouter(reservoir.blagues, 0, undefined, true)) return { repliques, memoire: retenu }
    } else if (choix < PART_BLAGUE_SEUL + PART_MURMURE && reservoir.murmures) {
      if (ajouter(reservoir.murmures, 0, undefined, true)) return { repliques, memoire: retenu }
    }
  } else if (choix < PART_SCENE_ECRITE) {
    // Une scène écrite en entier.
    const possibles = scenesDuLieu(
      reservoir.scenes ?? [],
      { lieu: demande.lieu, moment },
      2
    ).filter((s) => metiersAcceptent(s, [a, b]) && sceneNeuve(s, [a, b], retenu))
    const s = choisirScene(possibles, alea)
    if (s) {
      for (const [i, l] of s.lignes.entries()) {
        const locuteur = l.role === 0 ? 0 : 1
        const parleur = locuteur === 0 ? a : b
        const autre = locuteur === 0 ? b : a
        const cle = `${s.id}#${i}`
        repliques.push({
          locuteur,
          texte: remplir(l.texte, {
            prenom: autre.prenom,
            lieu: lieuDit(demande.lieu),
            moment,
            sujet
          }),
          cle,
          humour: s.humour
        })
        retenu = retenir(retenu, parleur.id, cle)
      }
      return { repliques, memoire: retenu }
    }
  } else if (choix < PART_SCENE_ECRITE + PART_BLAGUE_A_DEUX && reservoir.blagues) {
    // Une blague et la réaction du collègue (rire, soupir, contre-blague), parfois un mot pour finir.
    const avant = retenu
    if (ajouter(reservoir.blagues, 0)) {
      if (ajouter(reservoir.reactions ?? [], 1, 'blague')) {
        if (alea() < 0.35) ajouter(reservoir.chutes, 0)
        return { repliques, memoire: retenu }
      }
      repliques.length = 0
      retenu = avant
    }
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

// ---------- Scènes de groupe ----------

export interface DemandeGroupe {
  /** Le genre de place où se tient la scène (la machine à café, la salle de réunion…). */
  lieu: GenrePlace
  /** Trois ou quatre agents (au moins deux) ; l'ordre ne compte pas. */
  participants: readonly Participant[]
  /** L'heure de la journée, de 0 à 23,99. */
  heure: number
  /** Ce qui est vrai dans le bureau à cet instant (voir `DemandeScene`). */
  faits?: Faits
}

export interface RepliqueGroupe {
  /** Qui parle : l'indice du participant dans `DemandeGroupe.participants`. */
  locuteur: number
  texte: string
  cle: string
  humour: boolean
}

/** Joue une scène à plusieurs : une scène de groupe écrite, dont les rôles sont distribués selon
 *  les métiers. À défaut de scène possible (tout est récent, aucun métier ne convient), une scène à
 *  deux entre les deux premiers de ceux qui restent. Rend aussi la mémoire mise à jour. */
export function jouerGroupe(
  reservoir: Reservoir,
  demande: DemandeGroupe,
  memoire: Memoire,
  alea: Alea
): { repliques: RepliqueGroupe[]; memoire: Memoire } {
  const { participants } = demande
  if (participants.length < 2) return { repliques: [], memoire }
  // Un fait réel se raconte aussi en groupe, entre deux d'entre eux : celui qui a livré une
  // mission, s'il est là, et un voisin.
  if (demande.faits) {
    const livreurs = new Set((demande.faits.livrees ?? []).map((l) => l.agentId))
    const i = Math.max(
      0,
      participants.findIndex((p) => livreurs.has(p.id))
    )
    const j = i === 0 ? 1 : 0
    const fait = jouerFait(
      reservoir,
      {
        lieu: demande.lieu,
        a: participants[i],
        b: participants[j],
        heure: demande.heure,
        faits: demande.faits
      },
      memoire,
      alea
    )
    if (fait) {
      return {
        repliques: fait.repliques.map((r) => ({
          locuteur: r.locuteur === 0 ? i : j,
          texte: r.texte,
          cle: r.cle,
          humour: false
        })),
        memoire: fait.memoire
      }
    }
  }
  const moment = momentDe(demande.heure)
  const possibles = scenesDuLieu(
    reservoir.scenesGroupe ?? [],
    { lieu: demande.lieu, moment },
    participants.length
  )
  // On ne garde que les scènes dont les rôles se distribuent et dont aucune ligne n'est récente.
  const distribuees = new Map<string, Participant[]>()
  const jouables = possibles.filter((s) => {
    const qui = distribuer(s, participants, alea)
    if (!qui || !sceneNeuve(s, qui, memoire)) return false
    distribuees.set(s.id, qui)
    return true
  })
  const s = choisirScene(jouables, alea)
  const qui = s ? distribuees.get(s.id) : undefined
  if (s && qui) {
    const sujet = tirerSujet(vocabulairePour(qui[0].metier), alea)
    let retenu = memoire
    const repliques: RepliqueGroupe[] = s.lignes.map((l, i) => {
      const cle = `${s.id}#${i}`
      retenu = retenir(retenu, qui[l.role].id, cle)
      return {
        locuteur: participants.indexOf(qui[l.role]),
        texte: remplir(l.texte, {
          lieu: lieuDit(demande.lieu),
          moment,
          sujet,
          prenoms: qui.map((p) => p.prenom)
        }),
        cle,
        humour: s.humour
      }
    })
    return { repliques, memoire: retenu }
  }
  // Repli : une scène à deux entre deux participants tirés au hasard.
  const i = Math.min(participants.length - 1, Math.floor(alea() * participants.length))
  const autres = participants.map((_, k) => k).filter((k) => k !== i)
  const j = tirer(autres, alea)
  const jouee = jouerScene(
    reservoir,
    { lieu: demande.lieu, a: participants[i], b: participants[j], heure: demande.heure },
    memoire,
    alea
  )
  return {
    repliques: jouee.repliques.map((r) => ({
      locuteur: r.locuteur === 0 ? i : j,
      texte: r.texte,
      cle: r.cle,
      humour: r.humour === true
    })),
    memoire: jouee.memoire
  }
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
