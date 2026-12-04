// La carte du bureau : sols et murs, meubles, places où les personnages se rendent, et ce qui se
// traverse. Données pures : ni canevas ni horloge, pour que le trajet et la simulation se testent.

export const TUILE = 16

export type Direction = 'haut' | 'bas' | 'gauche' | 'droite'
export type Posture = 'assis' | 'debout'

export interface Case {
  x: number
  y: number
}

// ---------- Sols et murs ----------

/** `face` : mur vu de face (on y accroche fenêtres et tableaux) ; `mur` : dessus d'un mur. */
export type Sol =
  | 'mur'
  | 'face'
  | 'verre'
  | 'porte_vitree'
  | 'porte'
  | 'parquet'
  | 'parquet_patron'
  | 'moquette'
  | 'carrelage'

const LEGENDE: Record<string, Sol> = {
  '#': 'mur',
  '=': 'face',
  '|': 'verre',
  D: 'porte_vitree',
  d: 'porte',
  o: 'parquet',
  b: 'parquet_patron',
  m: 'moquette',
  l: 'carrelage'
}

// Colonnes 1-9 : bureau du patron (en haut, vitré) et salle de réunion (en bas).
// Colonnes 11-32 : open space (en haut) et coin détente (en bas, derrière une cloison).
const CARTE = [
  '#================================#',
  '#================================#',
  '#bbbbbbbbb|oooooooooooooooooooooo#',
  '#bbbbbbbbb|oooooooooooooooooooooo#',
  '#bbbbbbbbb|oooooooooooooooooooooo#',
  '#bbbbbbbbb|oooooooooooooooooooooo#',
  '#bbbbbbbbb|oooooooooooooooooooooo#',
  '#bbbbbbbbbDoooooooooooooooooooooo#',
  '#bbbbbbbbb|oooooooooooooooooooooo#',
  '#bbbbbbbbb|ooo######oo############',
  '###########ooo======ll===========#',
  '#=========#ooolllllllllllllllllll#',
  '#mmmmmmmmm#ooolllllllllllllllllll#',
  '#mmmmmmmmm#ooolllllllllllllllllll#',
  '#mmmmmmmmm#ooolllllllllllllllllll#',
  '#mmmmmmmmm#ooolllllllllllllllllll#',
  '#mmmmmmmmm#ooolllllllllllllllllll#',
  '#mmmmmmmmmdooolllllllllllllllllll#',
  '#mmmmmmmmm#ooolllllllllllllllllll#',
  '##################################'
]

export const LARGEUR = 34
export const HAUTEUR = CARTE.length

export function solEn(x: number, y: number): Sol {
  if (x < 0 || y < 0 || x >= LARGEUR || y >= HAUTEUR) return 'mur'
  return LEGENDE[CARTE[y][x]] ?? 'mur'
}

const SOLS_MARCHABLES: ReadonlySet<Sol> = new Set([
  'porte_vitree',
  'porte',
  'parquet',
  'parquet_patron',
  'moquette',
  'carrelage'
])

// ---------- Meubles ----------

/** `sol` : tapis, sous tout ; `mur` : accroché à une face de mur ; `objet` : trié avec les
 *  personnages selon sa profondeur. */
export type Couche = 'sol' | 'mur' | 'objet'

export interface Meuble {
  /** Nom du sprite dans l'atlas. */
  sprite: string
  /** Emprise au sol, en cases : coin haut gauche, largeur, hauteur. */
  x: number
  y: number
  l: number
  h: number
  couche: Couche
  /** Empêche de marcher sur l'emprise (objets seulement). */
  bloque: boolean
  /** Siège : on peut s'y rendre, mais un trajet évite d'y passer. */
  siege: boolean
  /** Décalage du dessin, en pixels : le sprite est centré sur l'emprise, posé sur son bas. */
  dx: number
  dy: number
  /** Ajouté à la profondeur de tri : positif pour passer devant un personnage assis. */
  profondeur: number
  /** Écran d'un poste : il s'allume quand l'agent y travaille. */
  ecranDuPoste?: number
}

type OptionsMeuble = Partial<Omit<Meuble, 'sprite' | 'x' | 'y' | 'l' | 'h'>>

function objet(
  sprite: string,
  x: number,
  y: number,
  l: number,
  h: number,
  options: OptionsMeuble = {}
): Meuble {
  return {
    sprite,
    x,
    y,
    l,
    h,
    couche: 'objet',
    bloque: true,
    siege: false,
    dx: 0,
    dy: 0,
    profondeur: 0,
    ...options
  }
}

function auMur(sprite: string, x: number, y: number, l: number, dx = 0, dy = 0): Meuble {
  return objet(sprite, x, y, l, 1, { couche: 'mur', bloque: false, dx, dy })
}

function auSol(sprite: string, x: number, y: number, l: number, h: number): Meuble {
  return objet(sprite, x, y, l, h, { couche: 'sol', bloque: false })
}

/** Chaise tournée vers `direction` ; vue de dos, son dossier passe devant la personne assise. */
function chaise(modele: string, x: number, y: number, direction: Direction): Meuble[] {
  const siege = { bloque: false, siege: true }
  if (direction === 'haut') {
    return [
      objet(`${modele}:haut`, x, y, 1, 1, { ...siege, profondeur: -0.5 }),
      objet(`${modele}:dossier`, x, y, 1, 1, { bloque: false, profondeur: 0.5 })
    ]
  }
  return [objet(`${modele}:${direction}`, x, y, 1, 1, { ...siege, profondeur: -0.5 })]
}

// ---------- Places ----------

export type GenrePlace =
  | 'poste'
  | 'visite'
  | 'reunion'
  | 'reunion_debout'
  | 'attente'
  | 'patron'
  | 'detente'
  | 'detente_debout'
  | 'cafe'
  | 'fontaine'
  | 'frigo'
  | 'distributeur'
  | 'fenetre'
  | 'bibliotheque'

/** Côté vers lequel s'étire la bulle d'un personnage arrivé à sa place, pour ne pas
 *  recouvrir celle de son voisin d'îlot. */
export type CoteBulle = 'gauche' | 'centre' | 'droite'

export interface Place {
  id: string
  genre: GenrePlace
  x: number
  y: number
  posture: Posture
  direction: Direction
  bulle: CoteBulle
  /** Poste concerné : le sien pour `poste`, celui du collègue pour `visite`. */
  poste?: number
  /** Place collée à une autre : son prénom descend d'un cran pour ne pas chevaucher le voisin. */
  etiquetteDecalee?: boolean
}

function place(
  genre: GenrePlace,
  x: number,
  y: number,
  posture: Posture,
  direction: Direction,
  extra: Partial<Pick<Place, 'bulle' | 'poste' | 'etiquetteDecalee'>> = {}
): Place {
  return { id: `${genre}:${x},${y}`, genre, x, y, posture, direction, bulle: 'centre', ...extra }
}

// ---------- Le lieu ----------

const meubles: Meuble[] = []
const places: Place[] = []

// Îlots de l'open space : deux bureaux face à deux autres. Les postes du bas tournent le dos
// à la salle (on voit leur écran), ceux du haut lui font face.
const ILOTS = [13, 19, 25]
const RANG_HAUT = 3
const RANG_BAS = 6
meubles.push(auSol('tapis:open', 12, 3, 18, 5))
let numeroPoste = 0
for (const [rang, x0] of ILOTS.entries()) {
  meubles.push(objet(`bureau:ilot:${rang}`, x0, 4, 4, 2))
  const sieges = [
    { x: x0, y: RANG_BAS, direction: 'haut' as const, bulle: 'gauche' as const },
    { x: x0 + 2, y: RANG_BAS, direction: 'haut' as const, bulle: 'droite' as const },
    { x: x0, y: RANG_HAUT, direction: 'bas' as const, bulle: 'gauche' as const },
    { x: x0 + 2, y: RANG_HAUT, direction: 'bas' as const, bulle: 'droite' as const }
  ]
  for (const s of sieges) {
    const poste = numeroPoste++
    meubles.push(...chaise('chaise', s.x, s.y, s.direction))
    const vueDeFace = s.direction === 'haut'
    meubles.push(
      objet(vueDeFace ? 'ecran:face' : 'ecran:dos', s.x, 4, 1, 2, {
        bloque: false,
        dy: vueDeFace ? -11 : -21,
        profondeur: 0.25,
        ecranDuPoste: poste
      })
    )
    places.push(place('poste', s.x, s.y, 'assis', s.direction, { bulle: s.bulle, poste }))
    // Le collègue qui passe se tient à côté de la chaise, tourné vers elle.
    places.push(place('visite', s.x + 1, s.y, 'debout', 'gauche', { poste }))
  }
}
export const NOMBRE_POSTES = numeroPoste

// Mur du haut de l'open space : fenêtres au-dessus des allées, horloge, tableaux.
for (const x of [11, 17, 23, 29]) {
  meubles.push(auMur('fenetre', x, 1, 2))
  places.push(place('fenetre', x, 2, 'debout', 'haut'))
}
meubles.push(auMur('horloge', 20, 1, 2, 0, -12))
meubles.push(auMur('tableau:1', 14, 1, 2, 0, -9))
meubles.push(auMur('tableau:2', 26, 1, 2, 0, -9))
meubles.push(objet('bibliotheque:1', 31, 2, 2, 1))
meubles.push(objet('imprimante', 31, 5, 2, 1))
meubles.push(objet('plante:haute', 32, 8, 1, 1))
meubles.push(objet('plante:buisson', 11, 9, 1, 1))
meubles.push(objet('poubelle', 17, 7, 1, 1))
meubles.push(objet('poubelle', 23, 7, 1, 1))

// Bureau du patron.
meubles.push(auSol('tapis:patron', 2, 3, 7, 6))
meubles.push(auMur('fenetre:large', 4, 1, 3))
meubles.push(auMur('diplome', 7, 1, 1, 0, -9))
meubles.push(objet('bibliotheque:2', 1, 2, 2, 1))
meubles.push(objet('meuble-bas', 8, 2, 2, 1))
meubles.push(objet('fauteuil-patron', 5, 3, 1, 1, { bloque: false, siege: true, profondeur: -0.5 }))
meubles.push(objet('bureau:patron', 3, 4, 5, 2))
meubles.push(...chaise('visiteur', 4, 6, 'haut'))
meubles.push(...chaise('visiteur', 6, 6, 'haut'))
meubles.push(objet('plante:haute', 1, 9, 1, 1))
meubles.push(objet('lampadaire', 9, 9, 1, 1))
export const PLACE_PATRON = place('patron', 5, 3, 'assis', 'bas')
places.push(PLACE_PATRON)
// File d'attente devant le bureau : le premier arrivé au centre, les suivants de part et
// d'autre, puis au second rang.
for (const [x, y] of [
  [5, 7],
  [3, 7],
  [7, 7],
  [4, 8],
  [6, 8],
  [2, 8],
  [8, 8],
  [2, 6],
  [8, 6]
]) {
  places.push(place('attente', x, y, 'debout', 'haut'))
}

// Salle de réunion.
meubles.push(auMur('tableau-blanc', 3, 11, 4, 0, -1))
meubles.push(auMur('tableau:3', 8, 11, 1, 0, -2))
meubles.push(objet('table-reunion', 3, 14, 5, 3))
meubles.push(objet('plante:haute', 1, 18, 1, 1))
meubles.push(objet('plante:buisson', 9, 12, 1, 1))
for (const [x, y, direction] of [
  [3, 13, 'bas'],
  [5, 13, 'bas'],
  [7, 13, 'bas'],
  [3, 17, 'haut'],
  [5, 17, 'haut'],
  [7, 17, 'haut'],
  [2, 15, 'droite'],
  [8, 15, 'gauche']
] as const) {
  meubles.push(...chaise('chaise-reunion', x, y, direction))
  places.push(place('reunion', x, y, 'assis', direction))
}
for (const [x, y] of [
  [4, 12],
  [6, 12],
  [2, 12],
  [1, 14],
  [9, 16],
  [1, 16]
]) {
  places.push(place('reunion_debout', x, y, 'debout', x < 3 ? 'droite' : x > 7 ? 'gauche' : 'bas'))
}

// Coin détente : bibliothèque, fontaine, cuisine le long de la cloison ; canapé et table.
meubles.push(objet('bibliotheque:3', 14, 11, 2, 1))
meubles.push(objet('bibliotheque:4', 16, 11, 2, 1))
meubles.push(objet('plante:haute', 18, 11, 1, 1))
meubles.push(objet('fontaine', 22, 11, 1, 1))
meubles.push(objet('cuisine', 23, 11, 5, 1))
meubles.push(objet('frigo', 28, 11, 1, 1))
meubles.push(objet('distributeur', 30, 11, 2, 1))
meubles.push(objet('plante:haute', 32, 11, 1, 1))
meubles.push(auMur('tableau:4', 24, 10, 2, 0, -3))
places.push(place('bibliotheque', 15, 12, 'debout', 'haut'))
places.push(place('fontaine', 22, 12, 'debout', 'haut'))
places.push(place('cafe', 24, 12, 'debout', 'haut'))
places.push(place('frigo', 28, 12, 'debout', 'haut'))
places.push(place('distributeur', 30, 12, 'debout', 'haut'))

meubles.push(auSol('tapis:detente', 15, 13, 6, 5))
meubles.push(objet('canape', 16, 14, 3, 1, { bloque: false, siege: true, profondeur: -0.5 }))
meubles.push(objet('table-basse', 16, 16, 3, 1))
meubles.push(
  objet('fauteuil:droite', 15, 16, 1, 1, { bloque: false, siege: true, profondeur: -0.5 })
)
meubles.push(
  objet('fauteuil:gauche', 19, 16, 1, 1, { bloque: false, siege: true, profondeur: -0.5 })
)
meubles.push(objet('lampadaire', 20, 13, 1, 1))
for (const x of [16, 17, 18]) {
  places.push(place('detente', x, 14, 'assis', 'bas', { etiquetteDecalee: x === 17 }))
}
places.push(place('detente', 15, 16, 'assis', 'droite'))
places.push(place('detente', 19, 16, 'assis', 'gauche'))

meubles.push(objet('table-bistrot', 25, 15, 2, 1))
for (const [x, y, direction] of [
  [25, 14, 'bas'],
  [26, 14, 'bas'],
  [25, 16, 'haut'],
  [26, 16, 'haut']
] as const) {
  meubles.push(...chaise('tabouret', x, y, direction))
  places.push(place('detente', x, y, 'assis', direction, { etiquetteDecalee: x === 26 }))
}
meubles.push(objet('babyfoot', 28, 16, 3, 1))
meubles.push(objet('portemanteau', 11, 12, 1, 1))
meubles.push(objet('plante:haute', 13, 15, 1, 1))
meubles.push(objet('cartons', 32, 17, 1, 2))
meubles.push(objet('cartons:petit', 31, 18, 1, 1))
meubles.push(objet('plante:buisson', 14, 18, 1, 1))
meubles.push(objet('plante:haute', 23, 18, 1, 1))
for (const [x, y, direction] of [
  [22, 15, 'bas'],
  [27, 16, 'droite'],
  [31, 16, 'gauche'],
  [21, 17, 'bas'],
  [24, 17, 'bas'],
  [30, 13, 'bas'],
  [31, 14, 'bas']
] as const) {
  places.push(place('detente_debout', x, y, 'debout', direction))
}

export const MEUBLES: readonly Meuble[] = meubles
export const PLACES: readonly Place[] = places

// ---------- Ce qui se traverse ----------

/** Coût pour entrer dans une case qui n'est pas un siège. */
export const COUT_PAS = 1
/** Un siège ne se traverse qu'à défaut d'autre chemin. */
export const COUT_SIEGE = 8

const couts = new Float64Array(LARGEUR * HAUTEUR)
for (let y = 0; y < HAUTEUR; y++) {
  for (let x = 0; x < LARGEUR; x++) {
    couts[y * LARGEUR + x] = SOLS_MARCHABLES.has(solEn(x, y)) ? COUT_PAS : Infinity
  }
}
for (const m of meubles) {
  if (m.couche !== 'objet' || (!m.bloque && !m.siege)) continue
  for (let y = m.y; y < m.y + m.h; y++) {
    for (let x = m.x; x < m.x + m.l; x++) {
      if (couts[y * LARGEUR + x] === Infinity) continue
      couts[y * LARGEUR + x] = m.bloque ? Infinity : COUT_SIEGE
    }
  }
}

/** Coût pour entrer dans la case ; `Infinity` si elle ne se traverse pas. */
export function coutCase(x: number, y: number): number {
  if (x < 0 || y < 0 || x >= LARGEUR || y >= HAUTEUR) return Infinity
  return couts[y * LARGEUR + x]
}

export const PLACE_PAR_ID: ReadonlyMap<string, Place> = new Map(places.map((p) => [p.id, p]))

const parGenre = (...genres: GenrePlace[]): Place[] =>
  genres.flatMap((g) => places.filter((p) => p.genre === g))

/** Postes, dans l'ordre d'attribution aux agents de l'équipe. */
export const POSTES = parGenre('poste').sort((a, b) => (a.poste ?? 0) - (b.poste ?? 0))
export const PLACES_REUNION = parGenre('reunion', 'reunion_debout')
export const PLACES_ATTENTE = parGenre('attente')
/** Où s'installent les agents sans poste, et où va un agent quand tout est pris. */
export const PLACES_DETENTE = parGenre('detente', 'detente_debout')
/** Où va un agent libre qui se dégourdit les jambes. Les visites se choisissent à part. */
export const PLACES_SORTIE = parGenre(
  'cafe',
  'fontaine',
  'frigo',
  'distributeur',
  'fenetre',
  'bibliotheque',
  'detente'
)
export const PLACES_VISITE = parGenre('visite')
