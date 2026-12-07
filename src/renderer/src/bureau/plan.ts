// La carte du bureau : sols et murs, meubles, places où les personnages se rendent, et ce qui se
// traverse. Données pures : ni canevas ni horloge, pour que le trajet et la simulation se testent.
//
// La disposition reprend celle d'un open space de série télévisée, en plus simple : l'accueil à
// gauche, le bureau du patron et la salle de réunion en haut, les îlots au centre, la
// comptabilité en bas à gauche, la cuisine et la salle de pause à droite, l'annexe tout au bout.

export const TUILE = 16

export type Direction = 'haut' | 'bas' | 'gauche' | 'droite'
export type Posture = 'assis' | 'debout'

export interface Case {
  x: number
  y: number
}

// ---------- Sols et murs ----------

/** `face` : mur vu de face (on y accroche fenêtres et tableaux) ; `mur` : dessus d'un mur. */
export type Sol = 'mur' | 'face' | 'verre' | 'porte' | 'moquette' | 'moquette_salle' | 'carrelage'

const LEGENDE: Record<string, Sol> = {
  '#': 'mur',
  '=': 'face',
  '|': 'verre',
  d: 'porte',
  m: 'moquette',
  s: 'moquette_salle',
  c: 'carrelage'
}

// Colonnes 1-8 : l'accueil, ouvert sur l'open space, avec la comptabilité en bas.
// Colonnes 10-16 : le bureau du patron, vitré côté accueil. Colonnes 18-27 : la salle de réunion.
// Colonnes 29-42, en haut : la salle de pause. En bas : l'open space (colonnes 1-27), la cuisine
// (29-35) et l'annexe (37-42).
const CARTE = [
  '#==========================================#',
  '#==========================================#',
  '#mmmmmmmm#sssssss#ssssssssss#ssssssssssssss#',
  'dmmmmmmmm|sssssss#ssssssssss#ssssssssssssss#',
  '#mmmmmmmm|sssssss#ssssssssss#ssssssssssssss#',
  '#mmmmmmmm|sssssss#ssssssssss#ssssssssssssss#',
  '#mmmmmmmm|sssssss#ssssssssss#ssssssssssssss#',
  '#mmmmmmmm|sssssss#ssssssssss#ssssssssssssss#',
  '#mmmmmmmm######m###m#########m###########m##',
  '#mmmmmmmm======m===m=========m===========m=#',
  '#mmmmmmmmmmmmmmmmmmmmmmmmmmm#ccccccc#mmmmmm#',
  '#mmmmmmmmmmmmmmmmmmmmmmmmmmm#ccccccc#mmmmmm#',
  '#mmmmmmmmmmmmmmmmmmmmmmmmmmm#ccccccc#mmmmmm#',
  '#mmmmmmmmmmmmmmmmmmmmmmmmmmmdccccccc#mmmmmm#',
  '#mmmmmmmmmmmmmmmmmmmmmmmmmmm#ccccccc#mmmmmm#',
  '#mmmmmmmmmmmmmmmmmmmmmmmmmmm#ccccccc#mmmmmm#',
  '#mmmmmmmmmmmmmmmmmmmmmmmmmmm#ccccccc#mmmmmm#',
  '#mmmmmmmmmmmmmmmmmmmmmmmmmmm#cccccccdmmmmmm#',
  '#mmmmmmmmmmmmmmmmmmmmmmmmmmm#ccccccc#mmmmmm#',
  '#mmmmmmmmmmmmmmmmmmmmmmmmmmm#ccccccc#mmmmmm#',
  '#mmmmmmmmmmmmmmmmmmmmmmmmmmm#ccccccc#mmmmmm#',
  '############################################'
]

export const LARGEUR = CARTE[0].length
export const HAUTEUR = CARTE.length

/** Repères de la carte, pour la teinte des murs : première colonne de la cuisine et de la
 *  salle de pause, mur qui sépare la cuisine de l'annexe, rangée des cloisons du haut. */
export const COLONNE_CUISINE = 29
export const COLONNE_ANNEXE = 36
export const LIGNE_CLOISON = 8

export function solEn(x: number, y: number): Sol {
  if (x < 0 || y < 0 || x >= LARGEUR || y >= HAUTEUR) return 'mur'
  return LEGENDE[CARTE[y][x]] ?? 'mur'
}

const SOLS_MARCHABLES: ReadonlySet<Sol> = new Set([
  'porte',
  'moquette',
  'moquette_salle',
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

/** Siège sans dossier à part (canapé, fauteuil) : on s'y assoit, on évite d'y passer. */
function assise(sprite: string, x: number, y: number, l: number): Meuble {
  return objet(sprite, x, y, l, 1, { bloque: false, siege: true, profondeur: -0.5 })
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
  /** Place collée à une autre sur la même rangée : son prénom descend d'un cran pour ne pas
   *  chevaucher celui du voisin. */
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

// ---------- Postes de travail ----------

const meubles: Meuble[] = []
const places: Place[] = []
let numeroPoste = 0

/** Plateau sur lequel est posé l'écran d'un poste : ses rangées, et un décalage du dessin quand
 *  ce n'est pas un bureau ordinaire de deux cases. */
interface Plateau {
  y: number
  h: number
  dx?: number
  dy?: number
}

/** Décalage de l'écran sur un bureau de deux cases : vu de face, il se pose au fond du plateau ;
 *  vu de dos, sur son bord avant. */
const DY_ECRAN_FACE = -11
const DY_ECRAN_DOS = -21

/** Poste : la chaise, l'écran sur le plateau, et la place du collègue qui passe le voir. */
function ajouterPoste(
  x: number,
  y: number,
  direction: 'haut' | 'bas',
  plateau: Plateau,
  bulle: CoteBulle
): void {
  const poste = numeroPoste++
  const vueDeFace = direction === 'haut'
  meubles.push(...chaise('chaise', x, y, direction))
  meubles.push(
    objet(vueDeFace ? 'ecran:face' : 'ecran:dos', x, plateau.y, 1, plateau.h, {
      bloque: false,
      dx: plateau.dx ?? 0,
      dy: plateau.dy ?? (vueDeFace ? DY_ECRAN_FACE : DY_ECRAN_DOS),
      profondeur: 0.25,
      ecranDuPoste: poste
    })
  )
  places.push(place('poste', x, y, 'assis', direction, { bulle, poste }))
  // Le collègue qui passe se tient à côté de la chaise, tourné vers elle ; son prénom descend
  // d'un cran pour ne pas couvrir celui du collègue assis.
  places.push(place('visite', x + 1, y, 'debout', 'gauche', { poste, etiquetteDecalee: true }))
}

/** Un bureau d'îlot fait trois cases de large : la chaise au milieu, assez loin de la voisine
 *  pour que les prénoms ne se chevauchent pas. */
const LARGEUR_BUREAU = 3

type Rang = 'haut' | 'bas'

/** Îlot de deux bureaux face à deux autres, sur deux rangées. `sieges` : les places occupées,
 *  par bureau (0 à gauche, 1 à droite) et par rang. Ceux du bas tournent le dos à la salle (on
 *  voit leur écran), ceux du haut lui font face. */
function ilot(
  sprite: string,
  x0: number,
  y0: number,
  sieges: readonly (readonly [bureau: 0 | 1, rang: Rang])[]
): void {
  meubles.push(objet(sprite, x0, y0, 2 * LARGEUR_BUREAU, 2))
  for (const [bureau, rang] of sieges) {
    const x = x0 + bureau * LARGEUR_BUREAU + 1
    const bulle = bureau === 0 ? 'gauche' : 'droite'
    if (rang === 'bas') ajouterPoste(x, y0 + 2, 'haut', { y: y0, h: 2 }, bulle)
    else ajouterPoste(x, y0 - 1, 'bas', { y: y0, h: 2 }, bulle)
  }
}

const ILOT_COMPLET = [
  [0, 'bas'],
  [1, 'bas'],
  [0, 'haut'],
  [1, 'haut']
] as const

// Les postes s'attribuent dans l'ordre de l'équipe : l'open space d'abord, puis l'accueil, la
// comptabilité et l'annexe.
ilot('bureau:ilot:0', 11, 12, ILOT_COMPLET)
ilot('bureau:ilot:1', 20, 12, ILOT_COMPLET)
ilot('bureau:ilot:2', 15, 17, ILOT_COMPLET)

// Accueil : un comptoir courbe face à l'entrée, qui remonte sur la gauche vers la porte ; une
// plante est posée sur cette extrémité, qu'elle empêche de traverser.
meubles.push(objet('accueil', 3, 7, 4, 1))
meubles.push(objet('plante:petite', 3, 6, 1, 1, { dy: -12, profondeur: TUILE + 1 }))
ajouterPoste(5, 6, 'bas', { y: 7, h: 1, dx: -13, dy: -16 }, 'centre')

// Comptabilité : trois bureaux, deux face à un.
ilot('bureau:ilot:compta', 2, 16, [
  [0, 'bas'],
  [0, 'haut'],
  [1, 'haut']
])

// Annexe : deux bureaux seuls, l'un derrière l'autre.
meubles.push(objet('bureau:seul:0', 38, 12, LARGEUR_BUREAU, 2))
ajouterPoste(39, 14, 'haut', { y: 12, h: 2 }, 'centre')
meubles.push(objet('bureau:seul:1', 38, 17, LARGEUR_BUREAU, 2))
ajouterPoste(39, 19, 'haut', { y: 17, h: 2 }, 'centre')

export const NOMBRE_POSTES = numeroPoste

// ---------- Accueil et comptabilité ----------

meubles.push(auMur('tableau:2', 3, 1, 2, 0, -9))
meubles.push(auMur('fenetre', 6, 1, 2))
meubles.push(assise('canape', 2, 2, 3))
meubles.push(objet('table-basse', 2, 3, 3, 1))
meubles.push(objet('plante:haute', 8, 2, 1, 1))
meubles.push(objet('portemanteau', 1, 5, 1, 1))
meubles.push(assise('fauteuil:gauche', 8, 4, 1))
meubles.push(objet('classeurs', 1, 10, 4, 1))
meubles.push(objet('plante:petite', 4, 10, 1, 1, { bloque: false, dy: -16, profondeur: 0.1 }))
meubles.push(objet('imprimante', 6, 10, 2, 1))
meubles.push(objet('plante:haute', 1, 12, 1, 1))
meubles.push(objet('plante:buisson', 8, 20, 1, 1))
meubles.push(objet('poubelle', 1, 20, 1, 1))
places.push(place('fenetre', 7, 2, 'debout', 'haut'))

// ---------- Bureau du patron ----------

meubles.push(auSol('tapis:patron', 10, 2, 7, 6))
meubles.push(auMur('fenetre:large', 12, 1, 3))
meubles.push(auMur('diplome', 16, 1, 1, 0, -9))
meubles.push(objet('bibliotheque:2', 10, 2, 2, 1))
meubles.push(objet('meuble-bas', 15, 2, 2, 1))
meubles.push(assise('fauteuil-patron', 13, 3, 1))
meubles.push(objet('bureau:patron', 11, 4, 5, 2))
meubles.push(...chaise('visiteur', 12, 6, 'haut'))
meubles.push(...chaise('visiteur', 14, 6, 'haut'))
meubles.push(objet('lampadaire', 10, 7, 1, 1))
meubles.push(objet('plante:haute', 16, 7, 1, 1))
// Stores de la cloison qui donne sur l'open space.
meubles.push(auMur('store', 10, 9, 2, 0, -2))
meubles.push(auMur('store', 12, 9, 2, 0, -2))
export const PLACE_PATRON = place('patron', 13, 3, 'assis', 'bas')
places.push(PLACE_PATRON)
// File d'attente devant le bureau : le premier arrivé au centre, les suivants autour.
for (const [x, y] of [
  [13, 6],
  [11, 7],
  [15, 7],
  [10, 5],
  [16, 5]
]) {
  places.push(place('attente', x, y, 'debout', 'haut'))
}

// ---------- Salle de réunion ----------

meubles.push(auMur('fenetre', 18, 1, 2))
meubles.push(auMur('tableau-blanc', 21, 1, 4, 0, -5))
meubles.push(auMur('tableau:3', 25, 1, 1, 0, -6))
meubles.push(auMur('fenetre', 26, 1, 2))
meubles.push(objet('table-reunion', 20, 4, 5, 2))
meubles.push(objet('plante:buisson', 18, 2, 1, 1))
meubles.push(objet('plante:haute', 27, 2, 1, 1))
meubles.push(auMur('store', 20, 9, 2, 0, -2))
meubles.push(auMur('store', 23, 9, 2, 0, -2))
for (const [x, y, direction] of [
  [20, 3, 'bas'],
  [22, 3, 'bas'],
  [24, 3, 'bas'],
  [20, 6, 'haut'],
  [22, 6, 'haut'],
  [24, 6, 'haut'],
  [19, 5, 'droite'],
  [25, 5, 'gauche']
] as const) {
  meubles.push(...chaise('chaise-reunion', x, y, direction))
  places.push(place('reunion', x, y, 'assis', direction, { etiquetteDecalee: x === 22 }))
}
for (const [x, y, direction] of [
  [18, 3, 'droite'],
  [27, 3, 'gauche'],
  [18, 7, 'droite'],
  [27, 7, 'gauche']
] as const) {
  places.push(place('reunion_debout', x, y, 'debout', direction, { etiquetteDecalee: true }))
}

// ---------- Open space ----------

meubles.push(auMur('horloge', 17, 9, 1, 0, -1))
meubles.push(objet('bibliotheque:1', 26, 10, 2, 1))
meubles.push(objet('fontaine', 27, 15, 1, 1))
meubles.push(objet('poubelle', 18, 13, 1, 1))
meubles.push(objet('poubelle', 14, 17, 1, 1))
meubles.push(objet('plante:haute', 10, 20, 1, 1))
meubles.push(objet('plante:buisson', 23, 20, 1, 1))
meubles.push(objet('cartons', 27, 19, 1, 2))
meubles.push(objet('cartons:petit', 26, 20, 1, 1))
places.push(place('bibliotheque', 27, 11, 'debout', 'haut'))
places.push(place('fontaine', 27, 16, 'debout', 'haut'))

// ---------- Cuisine ----------

meubles.push(objet('frigo', 30, 10, 1, 1))
meubles.push(objet('cuisine', 31, 10, 5, 1))
meubles.push(objet('table-bistrot', 31, 14, 2, 1))
meubles.push(objet('plante:haute', 29, 20, 1, 1))
meubles.push(objet('plante:buisson', 35, 20, 1, 1))
places.push(place('frigo', 30, 11, 'debout', 'haut'))
places.push(place('cafe', 32, 11, 'debout', 'haut', { etiquetteDecalee: true }))

// ---------- Salle de pause ----------

meubles.push(auMur('fenetre', 30, 1, 2))
meubles.push(auMur('fenetre', 34, 1, 2))
meubles.push(auMur('tableau:1', 32, 1, 2, 0, -9))
meubles.push(objet('plante:haute', 29, 2, 1, 1))
meubles.push(objet('plante:haute', 37, 2, 1, 1))
meubles.push(objet('distributeur', 39, 2, 2, 1))
meubles.push(objet('distributeur', 41, 2, 2, 1))
meubles.push(objet('plante:buisson', 42, 7, 1, 1))
meubles.push(objet('table-bistrot', 31, 5, 2, 1))
meubles.push(objet('table-bistrot', 35, 5, 2, 1))
places.push(place('fenetre', 30, 2, 'debout', 'haut'))
places.push(place('fenetre', 34, 2, 'debout', 'haut'))
places.push(place('distributeur', 39, 3, 'debout', 'haut'))
places.push(place('distributeur', 41, 3, 'debout', 'haut', { etiquetteDecalee: true }))

// ---------- Annexe ----------

meubles.push(auMur('tableau:4', 39, 9, 2, 0, -1))
meubles.push(objet('bibliotheque:3', 37, 10, 2, 1))
meubles.push(objet('bibliotheque:4', 41, 15, 2, 1))
meubles.push(objet('plante:haute', 42, 20, 1, 1))

// ---------- Où l'on s'installe sans poste ----------

// Le canapé de l'accueil d'abord : c'est là qu'apparaît un agent arrivé sans place.
places.push(place('detente', 2, 2, 'assis', 'bas'))
places.push(place('detente', 4, 2, 'assis', 'bas', { etiquetteDecalee: true }))
places.push(place('detente', 8, 4, 'assis', 'gauche'))
for (const [x0, y0, modele] of [
  [31, 5, 'chaise-reunion'],
  [35, 5, 'chaise-reunion'],
  [31, 14, 'tabouret']
] as const) {
  for (const [x, y, direction] of [
    [x0, y0 - 1, 'bas'],
    [x0 + 1, y0 - 1, 'bas'],
    [x0, y0 + 1, 'haut'],
    [x0 + 1, y0 + 1, 'haut']
  ] as const) {
    meubles.push(...chaise(modele, x, y, direction))
    places.push(place('detente', x, y, 'assis', direction, { etiquetteDecalee: x === x0 + 1 }))
  }
}
for (const [x, y, direction] of [
  [34, 14, 'gauche'],
  [30, 17, 'bas'],
  [38, 5, 'gauche'],
  [33, 7, 'haut'],
  [40, 6, 'haut']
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
