// La vie des agents libres : leurs envies (café, bavarder, fatigue), leurs affinités, leurs
// horaires, et les places qui ne sont pas des meubles du plan (les cent pas près d'un poste, le
// cercle autour de la machine à café, l'ascenseur). Tout est déterministe ou tiré de l'identifiant :
// rien n'est stocké, rien n'est demandé à Claude.
import {
  HAUTEUR,
  LARGEUR,
  COUT_PAS,
  PLACES,
  PLACE_PAR_ID,
  POSTES,
  coutCase,
  type Case,
  type Direction,
  type GenrePlace,
  type Place
} from './plan'

// ---------- Hasard stable ----------

/** Nombre stable entre 0 et 1, propre à un texte (FNV-1a et mélange final). */
export function tirage(texte: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < texte.length; i++) {
    h ^= texte.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  h ^= h >>> 15
  h = Math.imul(h, 0x2c1b3c6d)
  h ^= h >>> 12
  return (h >>> 0) / 4294967296
}

// ---------- Jauges ----------

/** Trois envies lentes, de 0 (satisfaite) à 1 (pressante). */
export interface Jauges {
  cafe: number
  bavarder: number
  fatigue: number
}

/** Temps qu'il faut à une envie pour passer de 0 à 1, en millisecondes. */
const MONTEE_MS = { cafe: 45 * 60_000, bavarder: 30 * 60_000, fatigue: 120 * 60_000 }

/** Chacun arrive avec des envies à lui : tous ne foncent pas au café en même temps. */
export function jaugesInitiales(agentId: string): Jauges {
  return {
    cafe: tirage(`${agentId}:cafe`) * 0.6,
    bavarder: tirage(`${agentId}:bavarder`) * 0.6,
    fatigue: tirage(`${agentId}:fatigue`) * 0.3
  }
}

const borner = (v: number): number => Math.max(0, Math.min(1, v))

/** Les envies montent avec le temps ; on se fatigue deux fois plus vite en travaillant. */
export function fairePasserLeTemps(j: Jauges, dtMs: number, auTravail: boolean): Jauges {
  return {
    cafe: borner(j.cafe + dtMs / MONTEE_MS.cafe),
    bavarder: borner(j.bavarder + dtMs / MONTEE_MS.bavarder),
    fatigue: borner(j.fatigue + (dtMs / MONTEE_MS.fatigue) * (auTravail ? 2 : 1))
  }
}

/** Café du matin de 8 h 30 à 10 h ; coup de mou de 14 h 45 à 15 h 45. */
export const CAFE_DU_MATIN = [8.5, 10] as const
export const COUP_DE_MOU = [14.75, 15.75] as const
const dans = (heure: number, [debut, fin]: readonly [number, number]): boolean =>
  heure >= debut && heure < fin

/** La fatigue de la soirée, ajoutée à celle qu'on ressent. */
const FATIGUE_DU_SOIR = 0.4

/** Les envies telles que l'heure les fait sentir : le café le matin, la fatigue vers 15 h et le
 *  soir. */
export function jaugesRessenties(j: Jauges, heure: number): Jauges {
  const soir = estLeSoir(heure)
  return {
    cafe: borner(j.cafe + (dans(heure, CAFE_DU_MATIN) ? 0.5 : 0)),
    bavarder: j.bavarder,
    fatigue: borner(j.fatigue + (dans(heure, COUP_DE_MOU) ? 0.5 : 0) + (soir ? FATIGUE_DU_SOIR : 0))
  }
}

/** Ce qu'une sortie apaise, selon l'endroit et la conversation qu'on y a eue. */
export function apaiser(j: Jauges, genre: GenrePlace | undefined, aBavarde: boolean): Jauges {
  const apres = { ...j }
  if (genre === 'cafe' || genre === 'frigo') apres.cafe = 0
  if (genre === 'fenetre' || genre === 'detente' || genre === 'detente_debout')
    apres.fatigue = borner(j.fatigue - 0.5)
  apres.bavarder = aBavarde ? 0 : borner(j.bavarder - 0.2)
  return apres
}

/** Ce que le déjeuner apaise. */
export function apresDejeuner(j: Jauges): Jauges {
  return { cafe: borner(j.cafe - 0.5), bavarder: 0, fatigue: borner(j.fatigue - 0.3) }
}

// ---------- Affinités ----------

/** Les duos qui s'entendent bien, écrits à la main d'après les rôles de l'équipe. */
const DUOS: readonly (readonly [string, string])[] = [
  ['jim', 'pam'],
  ['dwight', 'ryan'],
  ['kevin', 'oscar'],
  ['lea', 'pam'],
  ['darryl', 'lea'],
  ['darryl', 'jim'],
  ['jim', 'kevin'],
  ['kelly', 'ryan'],
  ['claude', 'tom'],
  ['dwight', 'tom']
]

const AFFINITE_DUO = 0.9

/** Entre 0,1 et 0,7 pour deux collègues quelconques, toujours la même ; 0,9 pour un duo. */
export function affinite(a: string, b: string): number {
  if (a === b) return 0
  const [x, y] = a < b ? [a, b] : [b, a]
  if (DUOS.some(([u, v]) => (u === x && v === y) || (u === y && v === x))) return AFFINITE_DUO
  return 0.1 + tirage(`${x}|${y}`) * 0.6
}

// ---------- Horaires ----------

/** Arrivée entre 8 h et 9 h, propre à chacun. Personne ne repart : tant que l'application est
 *  ouverte, l'équipe est là, le soir aussi. */
export function heureDArrivee(agentId: string): number {
  return 8 + tirage(`${agentId}:arrivee`)
}

/** Avant 8 h, l'application ouverte trouve tout le monde déjà là ; entre 8 h et 9 h, chacun
 *  arrive à son heure ; ensuite tout le monde est là. */
export function estArriveAuBureau(agentId: string, heure: number): boolean {
  return heure < 8 || heure >= heureDArrivee(agentId)
}

/** La soirée, de 18 h 30 au matin : moins de sorties, plus de fatigue. */
export const DEBUT_DE_SOIREE = 18.5
export function estLeSoir(heure: number): boolean {
  return heure >= DEBUT_DE_SOIREE || heure < 6
}

/** Le déjeuner, de 12 h à 13 h 30, à la cuisine. */
export const DEJEUNER = [12, 13.5] as const
export function estMidi(heure: number): boolean {
  return dans(heure, DEJEUNER)
}

/** Chacun descend déjeuner à son heure, dans la première demi-heure. */
export function heureDuDejeuner(agentId: string): number {
  return DEJEUNER[0] + tirage(`${agentId}:dejeuner`) * 0.5
}

/** Nombre d'agents libres qui peuvent être en pause à la fois : deux ou trois, pas plus, pour
 *  que le bureau ne s'agite pas ; le soir, deux au plus. Le déjeuner a son propre plafond : les
 *  places de la cuisine. */
export function plafondDesPauses(libresAuBureau: number, soir = false): number {
  const plafond = Math.min(3, Math.max(1, Math.floor(libresAuBureau / 2)))
  return soir ? Math.min(2, plafond) : plafond
}

/** Le soir, on attend plus longtemps entre deux sorties. */
export const ESPACEMENT_DU_SOIR = 2

// ---------- Places de la vie ----------

const parCase = new Set(PLACES.map((p) => `${p.x},${p.y}`))
const prises = new Set<string>()
const cle = (c: Case): string => `${c.x},${c.y}`
const libre = (c: Case): boolean =>
  coutCase(c.x, c.y) === COUT_PAS && !parCase.has(cle(c)) && !prises.has(cle(c))

function vers(depuis: Case, cible: Case): Direction {
  const dx = cible.x - depuis.x
  const dy = cible.y - depuis.y
  if (Math.abs(dx) >= Math.abs(dy) && dx !== 0) return dx > 0 ? 'droite' : 'gauche'
  return dy > 0 ? 'bas' : 'haut'
}

function nouvellePlace(
  genre: GenrePlace,
  c: Case,
  direction: Direction,
  extra: Partial<Place> = {}
): Place {
  prises.add(cle(c))
  return {
    id: `${genre}:${c.x},${c.y}:vie`,
    genre,
    x: c.x,
    y: c.y,
    posture: 'debout',
    direction,
    bulle: 'centre',
    etiquetteDecalee: true,
    ...extra
  }
}

/** Cases où l'on se tient, par distance de marche croissante depuis `depart` (sans passer par un
 *  siège), jusqu'à `portee` pas. */
function casesAutour(depart: Case, portee: number): { c: Case; d: number }[] {
  const vues = new Map<string, number>([[cle(depart), 0]])
  const file: Case[] = [depart]
  const resultat: { c: Case; d: number }[] = []
  while (file.length > 0) {
    const c = file.shift() as Case
    const d = vues.get(cle(c)) ?? 0
    if (d > 0 && libre(c)) resultat.push({ c, d })
    if (d >= portee) continue
    for (const [dx, dy] of [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0]
    ]) {
      const v = { x: c.x + dx, y: c.y + dy }
      if (v.x < 0 || v.y < 0 || v.x >= LARGEUR || v.y >= HAUTEUR) continue
      if (vues.has(cle(v)) || coutCase(v.x, v.y) !== COUT_PAS) continue
      vues.set(cle(v), d + 1)
      file.push(v)
    }
  }
  return resultat
}

/** L'ascenseur, dans le couloir de l'entrée : on en sort le matin. */
export const PLACES_ASCENSEUR: readonly Place[] = [
  { x: 2, y: 3 },
  { x: 1, y: 3 },
  { x: 3, y: 3 },
  { x: 1, y: 2 },
  { x: 2, y: 2 },
  { x: 3, y: 2 }
]
  .filter(libre)
  .map((c) => nouvellePlace('ascenseur', c, 'haut', { etiquetteDecalee: false }))

/** Les deux bouts du trajet de qui fait les cent pas près de son poste, en attendant un accord. */
export const CENT_PAS: ReadonlyMap<number, readonly [Place, Place]> = new Map(
  POSTES.flatMap((poste): [number, readonly [Place, Place]][] => {
    const autour = casesAutour(poste, 5)
    const premier = autour[0]
    if (!premier) return []
    const second = autour.find(
      ({ c }) =>
        Math.abs(c.x - premier.c.x) + Math.abs(c.y - premier.c.y) >= 2 &&
        Math.abs(c.x - premier.c.x) + Math.abs(c.y - premier.c.y) <= 3
    )
    if (!second) return []
    const a = nouvellePlace('attente', premier.c, vers(premier.c, poste))
    const b = nouvellePlace('attente', second.c, vers(second.c, poste))
    return [[poste.poste ?? -1, [a, b] as const]]
  })
)

/** Deux places de plus autour de la machine à café et de la fontaine, pour s'y attrouper. */
export const PLACES_AUTOUR: ReadonlyMap<string, readonly Place[]> = new Map(
  PLACES.filter((p) => p.genre === 'cafe' || p.genre === 'fontaine').map((centre) => [
    centre.id,
    casesAutour(centre, 2)
      .slice(0, 2)
      .map(({ c }) => nouvellePlace(centre.genre, c, vers(c, centre)))
  ])
)

/** Les places de la cuisine pour déjeuner : les tabourets, puis debout au comptoir. */
export const PLACES_CUISINE: readonly Place[] = [
  ...PLACES.filter((p) => p.x >= 31 && (p.genre === 'detente' || p.genre === 'detente_debout')),
  ...PLACES.filter((p) => p.genre === 'cafe' || p.genre === 'frigo'),
  ...PLACES.filter((p) => p.genre === 'cafe').flatMap((p) => PLACES_AUTOUR.get(p.id) ?? [])
]

const PLACES_DE_LA_VIE: readonly Place[] = [
  ...PLACES_ASCENSEUR,
  ...[...CENT_PAS.values()].flat(),
  ...[...PLACES_AUTOUR.values()].flat()
]

/** Toutes les places, celles du plan et celles de la vie. */
export const TOUTES_LES_PLACES: ReadonlyMap<string, Place> = new Map([
  ...PLACE_PAR_ID,
  ...PLACES_DE_LA_VIE.map((p): [string, Place] => [p.id, p])
])
