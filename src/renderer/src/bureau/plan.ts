// La carte du bureau : sols et murs, meubles, places où les personnages se rendent, et ce qui se
// traverse. Données pures : ni canevas ni horloge, pour que le trajet et la simulation se testent.
//
// La disposition reprend le plan de l'open space d'une série télévisée : on entre en haut à
// gauche par le couloir de l'ascenseur, devant le comptoir d'accueil en quart de cercle ; le
// bureau du patron et la salle de réunion longent le mur du haut ; au centre, deux grappes de
// trois bureaux (deux en long, face à face, un troisième en travers au bout) ; la comptabilité
// dans le coin en bas à gauche, un bureau fermé en bas à droite ; l'escalier, la cuisine et les
// toilettes se suivent au milieu ; l'annexe et la salle de pause sont tout à droite.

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
// Colonnes 6-29 : l'open space ; en haut, l'entrée (6-9), le bureau du patron (11-17), vitré
// côté entrée, et la salle de réunion (19-29), leurs deux portes côte à côte ; en bas à droite,
// un bureau fermé (24-29). Colonnes 31-39 : l'escalier, la cuisine, puis les deux toilettes.
// Colonnes 41-52 : l'annexe, avec la salle de pause en haut à droite (45-52) et un bureau
// cloisonné en bas à droite.
const CARTE = [
  '#====================================================#',
  '#====================================================#',
  '#cccc#mmmm#sssssss#sssssssssss#mmmmmmmmm#mmm#ssssssss#',
  '#ccccdmmmm|sssssss#sssssssssss#mmmmmmmmmdmmm#ssssssss#',
  '######mmmm|sssssss#sssssssssss#mmmmmmmmm#mmm#ssssssss#',
  '     #mmmm|sssssss#sssssssssss#mmmmmmmmm#mmm#ssssssss#',
  '     #mmmm|sssssss#sssssssssss#mmmmmmmmm#mmm#ssssssss#',
  '     #mmmm|sssssss#sssssssssss#mmmmmmmmm#mmmdssssssss#',
  '     #mmmm#######m#m###########mmmmmmmmm#mmm##########',
  '     #mmmm=======m=m==========#mmmmmmmmm#mmm=========#',
  '     #mmmmmmmmmmmmmmmmmmmmmmmmdmmmmmmmmm#mmmmmmmmmmmm#',
  '     #mmmmmmmmmmmmmmmmmmmmmmmm###########mmmmmmmmmmmm#',
  '     #mmmmmmmmmmmmmmmmmmmmmmmm#=========#mmmmmmmmmmmm#',
  '     #mmmmmmmmmmmmmmmmmmmmmmmm#ccccccccc#mmmmmmmmmmmm#',
  '     #mmmmmmmmmmmmmmmmmmmmmmmmdcccccccccdmmmmmmmmmmmm#',
  '     #mmmmmmmmmmmmmmmmmmmmmmmm#ccccccccc#mmmmmmmmmmmm#',
  '     #mmmmmmmmmmmmmmmmmmmmmmmm#ccccccccc#mmmmmmmmmmmm#',
  '     #mmmmmmmmmmmmmmmmmmmmmmmm##c#####c##mmmmmmmmmmmm#',
  '     #mmmmmmmmmmmmmmmmmmmmmmmm#=c=====c=#mmmmmmmmmmmm#',
  '     #mmmmmmmmmmmmmmmmm#####m##cccc#cccc#mmmmmmm####m#',
  '     #mmmmmmmmmmmmmmmmm|====m=#cccc#cccc#mmmmmmm|===m#',
  '     #mmmmmmmmmmmmmmmmm|mmmmmm#cccc#cccc#mmmmmmm|mmmm#',
  '     #mmmmmmmmmmmmmmmmm|mmmmmm#cccc#cccc#mmmmmmm|mmmm#',
  '     #mmmmmmmmmmmmmmmmm|mmmmmm#cccc#cccc#mmmmmmm|mmmm#',
  '     #mmmmmmmmmmmmmmmmm|mmmmmm#cccc#cccc#mmmmmmm|mmmm#',
  '     #################################################'
]

export const LARGEUR = CARTE[0].length
export const HAUTEUR = CARTE.length

/** Repères de la carte, pour la teinte des murs : première colonne de la cuisine, mur qui la
 *  sépare de l'annexe, mur gauche de la salle de pause, rangée des cloisons du haut. */
export const COLONNE_CUISINE = 31
export const COLONNE_ANNEXE = 40
export const COLONNE_PAUSE = 44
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

/** Où s'assoit l'occupant d'un poste. */
interface Siege extends Case {
  direction: Direction
  bulle: CoteBulle
}

/** Écran d'un poste : vu de face, de dos ou de profil selon le côté où l'on s'assoit ; la case
 *  du plateau où il se pose, la hauteur d'emprise qui le fait passer devant le plateau, et le
 *  décalage du dessin. */
interface Ecran extends Case {
  sprite: 'ecran:face' | 'ecran:dos' | 'ecran:cote:droite' | 'ecran:cote:gauche'
  h: number
  dx?: number
  dy: number
}

/** Où se tient le collègue qui passe voir l'occupant d'un poste. */
interface Visite extends Case {
  direction: Direction
}

/** Écran vu de face, au fond d'un plateau. */
const DY_ECRAN_FACE = -11
/** Écran de profil : il se pose sur un bureau en long, à hauteur de la chaise. */
const DY_ECRAN_PROFIL = -18
/** De combien l'écran de profil s'écarte du bord du bureau où l'on s'assoit. */
const DX_ECRAN_PROFIL = 10

/** Groupe de bureaux voisins : les agents sans figure se répartissent d'un îlot à l'autre. */
interface Ilot {
  zone: ZoneDePoste
  numero: number
}

function nouvelIlot(zone: ZoneDePoste): Ilot {
  return { zone, numero: numeroIlot++ }
}

/** Poste : la chaise, l'écran sur le plateau, et la place du collègue qui passe le voir. Sans
 *  précision, celui-ci se tient à côté d'une chaise vue de face ou de dos, et derrière une
 *  chaise de profil, par-dessus l'épaule : sous elle, le prénom de l'occupant le cacherait. */
function ajouterPoste(siege: Siege, ecran: Ecran, ilot: Ilot, visite?: Visite): void {
  const poste = numeroPoste++
  meubles.push(...chaise('chaise', siege.x, siege.y, siege.direction))
  meubles.push(
    objet(ecran.sprite, ecran.x, ecran.y, 1, ecran.h, {
      bloque: false,
      dx: ecran.dx ?? 0,
      dy: ecran.dy,
      profondeur: 0.25,
      ecranDuPoste: poste
    })
  )
  places.push(
    place('poste', siege.x, siege.y, 'assis', siege.direction, { bulle: siege.bulle, poste })
  )
  repartition.push({ poste, zone: ilot.zone, ilot: ilot.numero })
  const derriere = siege.direction === 'droite' ? -1 : siege.direction === 'gauche' ? 1 : 0
  const passage: Visite =
    visite ??
    (derriere !== 0
      ? { x: siege.x + derriere, y: siege.y, direction: siege.direction }
      : { x: siege.x + 1, y: siege.y, direction: 'gauche' })
  // Son prénom descend d'un cran pour ne pas couvrir celui du collègue assis.
  places.push(
    place('visite', passage.x, passage.y, 'debout', passage.direction, {
      poste,
      etiquetteDecalee: true
    })
  )
}

/** Les deux côtés d'un bureau en long, et le bout d'une grappe. */
type CoteDeGrappe = 'ouest' | 'est' | 'bout'

/** Poste assis sur le côté de deux bureaux en long de trois cases de large, posés côte à côte :
 *  à l'ouest on regarde vers la droite, à l'est vers la gauche, face à face. `y` : rangée de la
 *  chaise. */
function posteDeCote(x0: number, y: number, cote: 'ouest' | 'est', groupe: Ilot): void {
  const ouest = cote === 'ouest'
  ajouterPoste(
    {
      x: ouest ? x0 - 1 : x0 + 3,
      y,
      direction: ouest ? 'droite' : 'gauche',
      bulle: ouest ? 'gauche' : 'droite'
    },
    {
      sprite: ouest ? 'ecran:cote:droite' : 'ecran:cote:gauche',
      x: ouest ? x0 : x0 + 2,
      y,
      h: 2,
      dx: ouest ? DX_ECRAN_PROFIL : -DX_ECRAN_PROFIL,
      dy: DY_ECRAN_PROFIL
    },
    groupe
  )
}

/** Grappe de trois bureaux, sur trois cases de large et cinq de haut : deux bureaux en long,
 *  côte à côte, où l'on s'assoit face à face de part et d'autre, et un troisième en travers au
 *  bout, dont l'occupant regarde les deux autres. `sieges` : les places, dans l'ordre où on les
 *  attribue. */
function grappe(
  sprite: string,
  x0: number,
  y0: number,
  sieges: readonly CoteDeGrappe[],
  zone: ZoneDePoste
): void {
  const groupe = nouvelIlot(zone)
  meubles.push(objet(sprite, x0, y0, 3, 5))
  for (const cote of sieges) {
    if (cote !== 'bout') {
      posteDeCote(x0, y0 + 3, cote, groupe)
      continue
    }
    // L'écran, vu de dos, se pose au bord du plateau : cinq cases d'emprise le font passer
    // devant la grappe entière.
    ajouterPoste(
      { x: x0 + 1, y: y0 - 1, direction: 'bas', bulle: 'centre' },
      { sprite: 'ecran:dos', x: x0 + 1, y: y0, h: 5, dy: -69 },
      groupe
    )
  }
}

/** Deux bureaux en long côte à côte, sur trois cases de côté : on s'y fait face. */
function duo(sprite: string, x0: number, y0: number, zone: ZoneDePoste): void {
  const groupe = nouvelIlot(zone)
  meubles.push(objet(sprite, x0, y0, 3, 3))
  posteDeCote(x0, y0 + 1, 'ouest', groupe)
  posteDeCote(x0, y0 + 1, 'est', groupe)
}

/** Bureau seul, la chaise devant lui. */
function bureauSeul(sprite: string, x: number, y: number, zone: ZoneDePoste): void {
  meubles.push(objet(sprite, x, y, 3, 2))
  ajouterPoste(
    { x: x + 1, y: y + 2, direction: 'haut', bulle: 'centre' },
    { sprite: 'ecran:face', x: x + 1, y, h: 2, dy: DY_ECRAN_FACE },
    nouvelIlot(zone)
  )
}

// L'ordre de déclaration départage les îlots également occupés : il alterne les zones, pour
// qu'une petite équipe se répartisse dans tout le bureau. Dans la grappe des commerciaux, les
// deux premiers postes se font face ; le troisième est au bout.
grappe('bureau:grappe:0', 14, 13, ['est', 'ouest', 'bout'], 'vente')

// Accueil : un comptoir en quart de cercle de cinq cases de côté, qui part du mur de gauche,
// passe devant la personne de l'accueil puis redescend sur sa droite ; elle regarde vers
// l'open space. Qui vient la voir se tient de l'autre côté du comptoir. Le comptoir se pose en
// trois bandes, dont l'emprise suit l'arc : l'intérieur reste libre, et chaque bande passe
// derrière ou devant un personnage selon la rangée où il se tient. Le bras de droite passe
// derrière la personne assise, dont la tête dépasse sur le plan de travail.
meubles.push(objet('accueil:haut', 6, 12, 4, 2, { dx: 8 }))
meubles.push(objet('accueil:milieu', 8, 14, 3, 1, { dx: -16 }))
meubles.push(objet('accueil:bas', 9, 15, 2, 2, { dx: -24, dy: 5, profondeur: -17 }))
ajouterPoste(
  { x: 8, y: 15, direction: 'droite', bulle: 'centre' },
  { sprite: 'ecran:cote:droite', x: 9, y: 15, h: 2, dx: 7, dy: DY_ECRAN_PROFIL },
  nouvelIlot('accueil'),
  { x: 10, y: 13, direction: 'gauche' }
)

// Comptabilité : deux bureaux en travers, l'un derrière l'autre, où l'on se fait face, et un
// troisième en long au bout, à droite. Le premier poste attribué tourne le dos à la salle.
{
  const x0 = 7
  const y0 = 20
  const groupe = nouvelIlot('comptabilite')
  meubles.push(objet('bureau:compta', x0, y0, 5, 3))
  ajouterPoste(
    { x: x0 + 1, y: y0 + 3, direction: 'haut', bulle: 'centre' },
    { sprite: 'ecran:face', x: x0 + 1, y: y0, h: 3, dy: -14 },
    groupe
  )
  ajouterPoste(
    { x: x0 + 1, y: y0 - 1, direction: 'bas', bulle: 'centre' },
    { sprite: 'ecran:dos', x: x0 + 1, y: y0, h: 3, dy: -37 },
    groupe
  )
  ajouterPoste(
    { x: x0 + 5, y: y0 + 1, direction: 'gauche', bulle: 'droite' },
    { sprite: 'ecran:cote:gauche', x: x0 + 3, y: y0 + 1, h: 2, dx: 4, dy: DY_ECRAN_PROFIL },
    groupe
  )
}

// Le bureau cloisonné de l'annexe, en bas à droite.
bureauSeul('bureau:seul:0', 49, 21, 'annexe')
grappe('bureau:grappe:1', 22, 13, ['bout', 'ouest', 'est'], 'open-space')
duo('bureau:duo:0', 44, 14, 'annexe')
duo('bureau:duo:1', 18, 22, 'open-space')

// Un bureau en long contre le mur de droite de l'annexe.
meubles.push(objet('bureau:en-long', 51, 15, 2, 3))
ajouterPoste(
  { x: 50, y: 16, direction: 'droite', bulle: 'gauche' },
  { sprite: 'ecran:cote:droite', x: 51, y: 16, h: 2, dx: 12, dy: DY_ECRAN_PROFIL },
  nouvelIlot('annexe')
)

// Le bureau fermé de l'open space, puis celui du haut de l'annexe.
bureauSeul('bureau:seul:1', 25, 21, 'open-space')
bureauSeul('bureau:seul:2', 49, 10, 'annexe')

export const NOMBRE_POSTES = numeroPoste
/** Zone et îlot de chaque poste, dans l'ordre qui départage les îlots également occupés. */
export const REPARTITION_DES_POSTES: readonly PosteAAttribuer[] = repartition

// ---------- Entrée et accueil ----------

meubles.push(auMur('ascenseur', 1, 1, 2))
meubles.push(objet('plante:haute', 4, 2, 1, 1))
meubles.push(auMur('fenetre', 6, 1, 2))
meubles.push(objet('portemanteau', 9, 2, 1, 1))
// Les fauteuils d'attente, contre le mur de gauche.
for (const y of [5, 6, 7]) meubles.push(assise('fauteuil:droite', 6, y, 1))
// Contre le mur du bas, à droite de la comptabilité : l'imprimante, puis des classeurs.
meubles.push(objet('imprimante', 10, 24, 2, 1))
meubles.push(objet('classeurs', 12, 24, 4, 1))
meubles.push(objet('plante:petite', 15, 24, 1, 1, { bloque: false, dy: -16, profondeur: 0.1 }))
meubles.push(objet('plante:haute', 6, 24, 1, 1))
places.push(place('fenetre', 7, 2, 'debout', 'haut'))

// ---------- Bureau du patron ----------

meubles.push(auSol('tapis:patron', 11, 2, 7, 6))
meubles.push(auMur('fenetre:large', 13, 1, 3))
meubles.push(auMur('diplome', 17, 1, 1, 0, -9))
meubles.push(objet('bibliotheque:2', 11, 2, 2, 1))
meubles.push(objet('meuble-bas', 16, 2, 2, 1))
meubles.push(assise('fauteuil-patron', 14, 3, 1))
meubles.push(objet('bureau:patron', 12, 4, 5, 2))
meubles.push(...chaise('visiteur', 13, 6, 'haut'))
meubles.push(...chaise('visiteur', 15, 6, 'haut'))
meubles.push(objet('plante:haute', 17, 3, 1, 1))
meubles.push(objet('lampadaire', 11, 7, 1, 1))
// Stores de la cloison qui donne sur l'open space.
meubles.push(auMur('store', 12, 9, 2, 0, -2))
meubles.push(auMur('store', 14, 9, 2, 0, -2))
export const PLACE_PATRON = place('patron', 14, 3, 'assis', 'bas')
places.push(PLACE_PATRON)
// File d'attente devant le bureau : le premier arrivé au centre, les suivants autour.
for (const [x, y] of [
  [14, 6],
  [12, 7],
  [16, 7],
  [11, 5],
  [17, 5]
]) {
  places.push(place('attente', x, y, 'debout', 'haut'))
}

// ---------- Salle de réunion ----------

meubles.push(auMur('fenetre', 20, 1, 2))
meubles.push(auMur('tableau-blanc', 23, 1, 4, 0, -5))
meubles.push(auMur('fenetre', 28, 1, 2))
meubles.push(objet('table-reunion', 22, 4, 5, 2))
meubles.push(objet('plante:buisson', 19, 2, 1, 1))
meubles.push(objet('plante:haute', 29, 2, 1, 1))
meubles.push(auMur('store', 22, 9, 2, 0, -2))
meubles.push(auMur('store', 26, 9, 2, 0, -2))
for (const [x, y, direction] of [
  [22, 3, 'bas'],
  [24, 3, 'bas'],
  [26, 3, 'bas'],
  [22, 6, 'haut'],
  [24, 6, 'haut'],
  [26, 6, 'haut'],
  [21, 5, 'droite'],
  [27, 5, 'gauche']
] as const) {
  meubles.push(...chaise('chaise-reunion', x, y, direction))
  places.push(place('reunion', x, y, 'assis', direction, { etiquetteDecalee: x === 24 }))
}
for (const [x, y, direction] of [
  [20, 3, 'droite'],
  [28, 3, 'gauche'],
  [23, 7, 'haut'],
  [28, 7, 'gauche']
] as const) {
  places.push(place('reunion_debout', x, y, 'debout', direction, { etiquetteDecalee: true }))
}

// ---------- Open space ----------

meubles.push(auMur('horloge', 18, 9, 1, 0, -1))
// Sous la cloison du patron, un canapé ; sous celle de la salle de réunion, des meubles bas.
meubles.push(assise('canape', 12, 10, 3))
meubles.push(objet('meuble-bas', 21, 10, 2, 1))
meubles.push(objet('meuble-bas', 23, 10, 2, 1))
meubles.push(objet('bibliotheque:1', 27, 10, 2, 1))
meubles.push(objet('plante:haute', 29, 12, 1, 1))
meubles.push(objet('fontaine', 29, 16, 1, 1))
meubles.push(objet('poubelle', 19, 17, 1, 1))
// Un meuble bas contre les deux bureaux du bas.
meubles.push(objet('meuble-bas', 18, 21, 2, 1, { dx: 8 }))
// Le bureau fermé : un store sur sa cloison, une plante et des cartons à l'intérieur.
meubles.push(auMur('store', 25, 20, 2, 0, -2))
meubles.push(objet('plante:haute', 24, 24, 1, 1))
meubles.push(objet('cartons:petit', 29, 24, 1, 1))
places.push(place('bibliotheque', 27, 11, 'debout', 'haut'))
places.push(place('fontaine', 29, 17, 'debout', 'haut'))

// ---------- Escalier, cuisine et toilettes ----------

const TABLE_CUISINE = [37, 14] as const

meubles.push(auMur('fenetre', 31, 1, 2))
meubles.push(auMur('tableau:3', 38, 1, 1, 0, -6))
meubles.push(objet('escalier', 32, 2, 6, 5))
meubles.push(objet('plante:haute', 39, 2, 1, 1))
// La table est à droite, au bout du plan de travail : le passage d'une porte à l'autre la
// contourne par le bas, sans traverser ses tabourets. Le frigo est dans le coin opposé.
meubles.push(objet('cuisine', 31, 13, 5, 1))
meubles.push(objet('frigo', 31, 16, 1, 1))
meubles.push(objet('table-bistrot', TABLE_CUISINE[0], TABLE_CUISINE[1], 2, 1))
meubles.push(objet('wc', 34, 19, 1, 1))
meubles.push(objet('wc', 36, 19, 1, 1))
places.push(place('frigo', 32, 16, 'debout', 'gauche'))
places.push(place('cafe', 33, 14, 'debout', 'haut'))

// ---------- Salle de pause ----------

meubles.push(auMur('fenetre', 45, 1, 2))
meubles.push(objet('distributeur', 48, 2, 2, 1))
meubles.push(objet('distributeur', 50, 2, 2, 1))
meubles.push(objet('plante:haute', 52, 2, 1, 1))
// Trois tables, la première un peu plus haut : chaque chaise se rejoint sans en traverser une
// autre.
const TABLES_DE_PAUSE = [
  [45, 4],
  [48, 5],
  [51, 5]
] as const
for (const [x, y] of TABLES_DE_PAUSE) meubles.push(objet('table-bistrot', x, y, 2, 1))
places.push(place('fenetre', 46, 2, 'debout', 'haut'))
places.push(place('distributeur', 48, 3, 'debout', 'haut'))
places.push(place('distributeur', 50, 3, 'debout', 'haut', { etiquetteDecalee: true }))

// ---------- Annexe ----------

// Un coin salon en haut, sur le passage vers la salle de pause.
meubles.push(auMur('fenetre', 41, 1, 2))
meubles.push(assise('canape', 41, 2, 3))
meubles.push(assise('fauteuil:gauche', 43, 5, 1))
meubles.push(objet('plante:haute', 41, 8, 1, 1))
meubles.push(auMur('tableau:4', 45, 9, 2, 0, -1))
meubles.push(auMur('tableau:2', 47, 9, 2, 0, -1))
meubles.push(objet('bibliotheque:3', 41, 10, 2, 1))
meubles.push(objet('bibliotheque:4', 41, 24, 2, 1))
meubles.push(objet('plante:haute', 46, 24, 1, 1))
meubles.push(objet('poubelle', 48, 18, 1, 1))
places.push(place('bibliotheque', 41, 11, 'debout', 'haut'))

// ---------- Où l'on s'installe sans poste ----------

// Les fauteuils de l'entrée d'abord : c'est là qu'apparaît un agent arrivé sans place.
places.push(place('detente', 6, 5, 'assis', 'droite'))
places.push(place('detente', 6, 7, 'assis', 'droite'))
places.push(place('detente', 12, 10, 'assis', 'bas'))
places.push(place('detente', 14, 10, 'assis', 'bas', { etiquetteDecalee: true }))
places.push(place('detente', 41, 2, 'assis', 'bas'))
places.push(place('detente', 43, 2, 'assis', 'bas', { etiquetteDecalee: true }))
places.push(place('detente', 43, 5, 'assis', 'gauche'))
for (const [x0, y0, modele] of [
  ...TABLES_DE_PAUSE.map(([x, y]) => [x, y, 'chaise-reunion'] as const),
  [...TABLE_CUISINE, 'tabouret']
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
  [36, 14, 'droite'],
  [47, 7, 'droite'],
  [50, 7, 'gauche']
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
