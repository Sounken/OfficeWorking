// La carte du bureau : sols et murs, meubles, places où les personnages se rendent, et ce qui se
// traverse. Données pures : ni canevas ni horloge, pour que le trajet et la simulation se testent.
//
// La disposition reprend le plan de l'open space d'une série télévisée : on entre en haut à
// gauche par le couloir de l'ascenseur, devant le comptoir d'accueil ; le bureau du patron et la
// salle de réunion longent le mur du haut ; les îlots occupent le centre, la comptabilité le coin
// en bas à gauche ; l'escalier, la cuisine et les toilettes se suivent au milieu ; l'annexe et la
// salle de pause sont tout à droite.

import type { PosteAAttribuer } from './attribution'
import type { ZoneDePoste } from './figures'

export const TUILE = 16

export type Direction = 'haut' | 'bas' | 'gauche' | 'droite'
export type Posture = 'assis' | 'debout'

export interface Case {
  x: number
  y: number
}

// ---------- Sols et murs ----------

/** `face` : mur vu de face (on y accroche fenêtres et tableaux) ; `mur` : dessus d'un mur ;
 *  `vide` : hors du bâtiment, rien n'y est dessiné. */
export type Sol =
  'mur' | 'face' | 'verre' | 'porte' | 'moquette' | 'moquette_salle' | 'carrelage' | 'vide'

const LEGENDE: Record<string, Sol> = {
  '#': 'mur',
  '=': 'face',
  '|': 'verre',
  d: 'porte',
  m: 'moquette',
  s: 'moquette_salle',
  c: 'carrelage',
  ' ': 'vide'
}

// Colonnes 1-4, en haut : le couloir de l'ascenseur, hors du bureau, et la porte d'entrée.
// Colonnes 6-26 : l'open space ; en haut, l'entrée (6-8), le bureau du patron (10-16), vitré
// côté entrée, et la salle de réunion (18-26). Colonnes 28-36 : l'escalier, la cuisine, puis les
// deux toilettes. Colonnes 38-49 : l'annexe, avec la salle de pause en haut à droite (42-49) et
// un bureau cloisonné en bas à droite.
const CARTE = [
  '#=================================================#',
  '#=================================================#',
  '#cccc#mmm#sssssss#sssssssss#mmmmmmmmm#mmm#ssssssss#',
  '#ccccdmmm|sssssss#sssssssss#mmmmmmmmm#mmm#ssssssss#',
  '######mmm|sssssss#sssssssss#mmmmmmmmm#mmm#ssssssss#',
  '     #mmm|sssssss#sssssssss#mmmmmmmmm#mmm#ssssssss#',
  '     #mmm|sssssss#sssssssss#mmmmmmmmm#mmm#ssssssss#',
  '     #mmm|sssssss#sssssssss#mmmmmmmmm#mmmdssssssss#',
  '     #mmm#m#######m#########m#########mmm##########',
  '     #mmm=m=======m=========m=========mmm=========#',
  '     #mmmmmmmmmmmmmmmmmmmmm#ccccccccc#mmmmmmmmmmmm#',
  '     #mmmmmmmmmmmmmmmmmmmmm#ccccccccc#mmmmmmmmmmmm#',
  '     #mmmmmmmmmmmmmmmmmmmmmdcccccccccdmmmmmmmmmmmm#',
  '     #mmmmmmmmmmmmmmmmmmmmm#ccccccccc#mmmmmmmmmmmm#',
  '     #mmmmmmmmmmmmmmmmmmmmm#ccccccccc#mmmmmmmmmmmm#',
  '     #mmmmmmmmmmmmmmmmmmmmm#ccccccccc#mmmmmmmmmmmm#',
  '     #mmmmmmmmmmmmmmmmmmmmm###c###c###mmmmmmm####m#',
  '     #mmmmmmmmmmmmmmmmmmmmm#==c===c===mmmmmmm|===m#',
  '     #mmmmmmmmmmmmmmmmmmmmm#cccc#cccc#mmmmmmm|mmmm#',
  '     #mmmmmmmmmmmmmmmmmmmmm#cccc#cccc#mmmmmmm|mmmm#',
  '     #mmmmmmmmmmmmmmmmmmmmm#cccc#cccc#mmmmmmm|mmmm#',
  '     ##############################################'
]

export const LARGEUR = CARTE[0].length
export const HAUTEUR = CARTE.length

/** Repères de la carte, pour la teinte des murs : première colonne de la cuisine, mur qui la
 *  sépare de l'annexe, mur gauche de la salle de pause, rangée des cloisons du haut. */
export const COLONNE_CUISINE = 28
export const COLONNE_ANNEXE = 37
export const COLONNE_PAUSE = 41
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
const repartition: PosteAAttribuer[] = []
let numeroPoste = 0
let numeroIlot = 0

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

/** Groupe de bureaux voisins : les agents sans figure se répartissent d'un îlot à l'autre. */
interface Ilot {
  zone: ZoneDePoste
  numero: number
}

function nouvelIlot(zone: ZoneDePoste): Ilot {
  return { zone, numero: numeroIlot++ }
}

/** Poste : la chaise, l'écran sur le plateau, et la place du collègue qui passe le voir. */
function ajouterPoste(
  x: number,
  y: number,
  direction: 'haut' | 'bas',
  plateau: Plateau,
  bulle: CoteBulle,
  ilot: Ilot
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
  repartition.push({ poste, zone: ilot.zone, ilot: ilot.numero })
  // Le collègue qui passe se tient à côté de la chaise, tourné vers elle ; son prénom descend
  // d'un cran pour ne pas couvrir celui du collègue assis.
  places.push(place('visite', x + 1, y, 'debout', 'gauche', { poste, etiquetteDecalee: true }))
}

/** Un bureau d'îlot fait trois cases de large : la chaise au milieu, assez loin de la voisine
 *  pour que les prénoms ne se chevauchent pas. */
const LARGEUR_BUREAU = 3

type Rang = 'haut' | 'bas'

/** Îlot de deux bureaux sur deux rangées, face à face. `sieges` : les places occupées, par
 *  bureau (0 à gauche, 1 à droite) et par rang, dans l'ordre où on les attribue. Ceux du bas
 *  tournent le dos à la salle (on voit leur écran), ceux du haut lui font face. */
function ilot(
  sprite: string,
  x0: number,
  y0: number,
  sieges: readonly (readonly [bureau: 0 | 1, rang: Rang])[],
  zone: ZoneDePoste
): void {
  const groupe = nouvelIlot(zone)
  meubles.push(objet(sprite, x0, y0, 2 * LARGEUR_BUREAU, 2))
  for (const [bureau, rang] of sieges) {
    const x = x0 + bureau * LARGEUR_BUREAU + 1
    const bulle = bureau === 0 ? 'gauche' : 'droite'
    if (rang === 'bas') ajouterPoste(x, y0 + 2, 'haut', { y: y0, h: 2 }, bulle, groupe)
    else ajouterPoste(x, y0 - 1, 'bas', { y: y0, h: 2 }, bulle, groupe)
  }
}

/** Bureau seul, la chaise devant lui. */
function bureauSeul(sprite: string, x: number, y: number, zone: ZoneDePoste): void {
  meubles.push(objet(sprite, x, y, LARGEUR_BUREAU, 2))
  ajouterPoste(x + 1, y + 2, 'haut', { y, h: 2 }, 'centre', nouvelIlot(zone))
}

// L'ordre de déclaration départage les îlots également occupés : il alterne les zones, pour
// qu'une petite équipe se répartisse dans tout le bureau. Dans l'îlot des commerciaux, les deux
// premiers postes se font face.
ilot(
  'bureau:ilot:0',
  12,
  12,
  [
    [0, 'bas'],
    [0, 'haut'],
    [1, 'bas']
  ],
  'vente'
)

// Accueil : un comptoir courbe juste devant la porte d'entrée, qui remonte sur la gauche vers
// elle ; la personne de l'accueil lui fait face, tournée vers qui entre. Une plante est posée sur
// l'extrémité de la courbe, qu'elle empêche de traverser.
meubles.push(objet('accueil', 6, 11, 4, 1))
meubles.push(objet('plante:petite', 6, 10, 1, 1, { dy: -12, profondeur: TUILE + 1 }))
ajouterPoste(8, 12, 'haut', { y: 11, h: 1, dx: -3, dy: -14 }, 'centre', nouvelIlot('accueil'))

// Comptabilité : trois bureaux groupés dans le coin, deux face à un.
ilot(
  'bureau:ilot:compta',
  6,
  17,
  [
    [0, 'bas'],
    [0, 'haut'],
    [1, 'haut']
  ],
  'comptabilite'
)

ilot(
  'bureau:ilot:3',
  41,
  12,
  [
    [0, 'bas'],
    [1, 'bas'],
    [0, 'haut']
  ],
  'annexe'
)
ilot(
  'bureau:ilot:1',
  19,
  12,
  [
    [0, 'bas'],
    [0, 'haut'],
    [1, 'bas']
  ],
  'open-space'
)
ilot(
  'bureau:ilot:2',
  14,
  17,
  [
    [0, 'bas'],
    [1, 'bas']
  ],
  'open-space'
)
bureauSeul('bureau:seul:1', 47, 10, 'annexe')
bureauSeul('bureau:seul:0', 22, 17, 'open-space')
bureauSeul('bureau:seul:2', 38, 17, 'annexe')
// Le bureau cloisonné de l'annexe.
bureauSeul('bureau:seul:3', 46, 18, 'annexe')

export const NOMBRE_POSTES = numeroPoste
/** Zone et îlot de chaque poste, dans l'ordre qui départage les îlots également occupés. */
export const REPARTITION_DES_POSTES: readonly PosteAAttribuer[] = repartition

// ---------- Entrée et accueil ----------

meubles.push(auMur('ascenseur', 1, 1, 2))
meubles.push(objet('plante:haute', 4, 2, 1, 1))
meubles.push(auMur('fenetre', 6, 1, 2))
meubles.push(objet('portemanteau', 8, 2, 1, 1))
// Les fauteuils d'attente, contre le mur de gauche.
for (const y of [5, 6, 7]) meubles.push(assise('fauteuil:droite', 6, y, 1))
meubles.push(objet('classeurs', 6, 14, 4, 1))
meubles.push(objet('plante:petite', 9, 14, 1, 1, { bloque: false, dy: -16, profondeur: 0.1 }))
meubles.push(objet('imprimante', 10, 14, 2, 1))
meubles.push(objet('plante:haute', 6, 20, 1, 1))
meubles.push(objet('poubelle', 12, 20, 1, 1))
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
meubles.push(objet('plante:haute', 16, 3, 1, 1))
meubles.push(objet('lampadaire', 16, 7, 1, 1))
// Stores de la cloison qui donne sur l'open space.
meubles.push(auMur('store', 12, 9, 2, 0, -2))
meubles.push(auMur('store', 14, 9, 2, 0, -2))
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
meubles.push(auMur('fenetre', 25, 1, 2))
meubles.push(objet('table-reunion', 20, 4, 5, 2))
meubles.push(objet('plante:buisson', 18, 2, 1, 1))
meubles.push(objet('plante:haute', 26, 2, 1, 1))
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
  [26, 3, 'gauche'],
  [21, 7, 'haut'],
  [26, 7, 'gauche']
] as const) {
  places.push(place('reunion_debout', x, y, 'debout', direction, { etiquetteDecalee: true }))
}

// ---------- Open space ----------

meubles.push(auMur('horloge', 17, 9, 1, 0, -1))
meubles.push(objet('bibliotheque:1', 25, 10, 2, 1))
meubles.push(objet('fontaine', 26, 15, 1, 1))
meubles.push(objet('poubelle', 18, 13, 1, 1))
meubles.push(objet('poubelle', 13, 17, 1, 1))
meubles.push(objet('plante:buisson', 21, 20, 1, 1))
meubles.push(objet('cartons', 26, 19, 1, 2))
meubles.push(objet('cartons:petit', 25, 20, 1, 1))
places.push(place('bibliotheque', 25, 11, 'debout', 'haut'))
places.push(place('fontaine', 26, 16, 'debout', 'haut'))

// ---------- Escalier, cuisine et toilettes ----------

meubles.push(auMur('fenetre', 28, 1, 2))
meubles.push(auMur('tableau:3', 30, 1, 1, 0, -6))
meubles.push(objet('escalier', 31, 2, 6, 5))
meubles.push(objet('plante:haute', 28, 2, 1, 1))
meubles.push(objet('frigo', 29, 10, 1, 1))
meubles.push(objet('cuisine', 30, 10, 5, 1))
meubles.push(objet('plante:haute', 36, 10, 1, 1))
meubles.push(objet('table-bistrot', 32, 13, 2, 1))
meubles.push(objet('wc', 28, 18, 1, 1))
meubles.push(objet('wc', 36, 18, 1, 1))
places.push(place('frigo', 29, 11, 'debout', 'haut'))
places.push(place('cafe', 31, 11, 'debout', 'haut', { etiquetteDecalee: true }))

// ---------- Salle de pause ----------

meubles.push(auMur('fenetre', 42, 1, 2))
meubles.push(auMur('tableau:1', 44, 1, 2, 0, -9))
meubles.push(objet('plante:haute', 42, 2, 1, 1))
meubles.push(objet('distributeur', 46, 2, 2, 1))
meubles.push(objet('distributeur', 48, 2, 2, 1))
for (const x of [42, 45, 48]) meubles.push(objet('table-bistrot', x, 5, 2, 1))
places.push(place('fenetre', 43, 2, 'debout', 'haut'))
places.push(place('distributeur', 46, 3, 'debout', 'haut'))
places.push(place('distributeur', 48, 3, 'debout', 'haut', { etiquetteDecalee: true }))

// ---------- Annexe ----------

// Un coin salon en haut, sur le passage vers la salle de pause.
meubles.push(auMur('fenetre', 39, 1, 2))
meubles.push(assise('canape', 38, 2, 3))
meubles.push(assise('fauteuil:gauche', 40, 4, 1))
meubles.push(objet('plante:haute', 38, 8, 1, 1))
meubles.push(auMur('tableau:4', 42, 9, 2, 0, -1))
meubles.push(auMur('tableau:2', 46, 9, 2, 0, -1))
meubles.push(objet('bibliotheque:3', 38, 10, 2, 1))
meubles.push(objet('bibliotheque:4', 42, 20, 2, 1))
meubles.push(objet('plante:haute', 44, 16, 1, 1))
places.push(place('bibliotheque', 38, 11, 'debout', 'haut'))

// ---------- Où l'on s'installe sans poste ----------

// Les fauteuils de l'entrée d'abord : c'est là qu'apparaît un agent arrivé sans place.
places.push(place('detente', 6, 5, 'assis', 'droite'))
places.push(place('detente', 6, 7, 'assis', 'droite'))
places.push(place('detente', 38, 2, 'assis', 'bas'))
places.push(place('detente', 40, 2, 'assis', 'bas', { etiquetteDecalee: true }))
places.push(place('detente', 40, 4, 'assis', 'gauche'))
for (const [x0, y0, modele] of [
  [42, 5, 'chaise-reunion'],
  [45, 5, 'chaise-reunion'],
  [48, 5, 'chaise-reunion'],
  [32, 13, 'tabouret']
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
  [34, 13, 'gauche'],
  [44, 7, 'haut'],
  [47, 7, 'haut']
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

/** Postes, rangés par numéro : `POSTES[n]` est le poste n. */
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
