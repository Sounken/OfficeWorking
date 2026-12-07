// Le mobilier tiré d'un pack de pixel art : la planche « Roguelike Indoor » de Kenney, dans le
// domaine public (voir `planches/LICENCE.md`). Même vue de dessus que le reste du bureau, en
// tuiles de 16 px. Chaque meuble est une région de la planche, ou un assemblage de tuiles quand
// le plan veut une taille que la planche n'a pas. Le pack n'a ni écran, ni chaise à roulettes, ni
// appareil de bureau : ceux-là restent dessinés dans `sprites.ts`.
import urlPlanche from './planches/roguelikeIndoor_transparent.png'
import {
  accessoiresReunion,
  accessoiresTableBasse,
  ajouter,
  appareilsCuisine,
  creerToile,
  objetsSurMeubleBas,
  vaseBistrot,
  type Atlas,
  type Crayon,
  type Sprite
} from './sprites'

/** Côté d'une tuile de la planche, et pas d'une tuile à la suivante (marge d'un pixel). */
const COTE = 16
const PAS = 17

/** Colonne et ligne d'une tuile dans la planche. */
type Tuile = readonly [colonne: number, ligne: number]

/** Chaque modèle de chaise occupe une ligne de la planche, une colonne par orientation. */
const COLONNE_CHAISE = { bas: 0, haut: 1, droite: 2, gauche: 3 } as const
const LIGNE_CHAISE = {
  'chaise-reunion': 7,
  visiteur: 2,
  tabouret: 4
} as const
/** Vue de dos, le dossier repasse devant la personne assise à partir de cette ligne de pixels :
 *  la tête et les épaules restent visibles au-dessus. */
const DEBUT_DOSSIER = 6

const TUILES = {
  /** Table ovale de deux tuiles, étirée pour la salle de réunion, telle quelle au coin détente. */
  tableOvale: [
    [3, 0],
    [4, 0]
  ],
  /** Table droite de trois tuiles : extrémité gauche, milieu, extrémité droite. */
  tableDroite: [
    [0, 0],
    [1, 0],
    [2, 0]
  ],
  /** Plan de travail de la cuisine, de gauche à droite : bout, tiroirs, bouteilles, évier, bout. */
  planDeTravail: [
    [0, 12],
    [1, 12],
    [5, 12],
    [8, 12],
    [9, 12]
  ],
  meubleBas: [
    [0, 16],
    [1, 16]
  ],
  plante: [16, 0]
} as const satisfies Record<string, Tuile | readonly Tuile[]>

/** Charge la planche puis ajoute à l'atlas, sous les noms qu'attend le plan, les meubles qui
 *  en viennent. */
export async function chargerMobilier(atlas: Atlas): Promise<void> {
  const planche = new Image()
  planche.src = urlPlanche
  await planche.decode()
  ajouterMobilier(atlas, planche)
}

function ajouterMobilier(atlas: Atlas, planche: HTMLImageElement): void {
  for (const [modele, ligne] of Object.entries(LIGNE_CHAISE)) {
    for (const [direction, colonne] of Object.entries(COLONNE_CHAISE)) {
      atlas.set(`${modele}:${direction}`, region(planche, [colonne, ligne]))
    }
    atlas.set(
      `${modele}:dossier`,
      region(planche, [COLONNE_CHAISE.haut, ligne], DEBUT_DOSSIER, COTE - DEBUT_DOSSIER)
    )
  }

  atlas.set('plante:buisson', region(planche, TUILES.plante))

  ajouter(atlas, 'table-reunion', 80, 32, (c) => {
    etirer(c, rangee(planche, TUILES.tableOvale), 80, 32)
    accessoiresReunion(c)
  })
  ajouter(atlas, 'table-bistrot', 32, 16, (c) => {
    c.ctx.drawImage(rangee(planche, TUILES.tableOvale), 0, 0)
    vaseBistrot(c)
  })
  ajouter(atlas, 'table-basse', 48, 16, (c) => {
    c.ctx.drawImage(rangee(planche, TUILES.tableDroite), 0, 0)
    accessoiresTableBasse(c)
  })
  ajouter(atlas, 'cuisine', 80, 30, (c) => {
    c.ctx.drawImage(rangee(planche, TUILES.planDeTravail), 0, 30 - COTE)
    appareilsCuisine(c)
  })
  ajouter(atlas, 'meuble-bas', 32, 24, (c) => {
    c.ctx.drawImage(rangee(planche, TUILES.meubleBas), 0, 24 - COTE)
    objetsSurMeubleBas(c)
  })
}

function region(
  planche: HTMLImageElement,
  [colonne, ligne]: Tuile,
  depuis = 0,
  hauteur = COTE
): Sprite {
  return { image: planche, sx: colonne * PAS, sy: ligne * PAS + depuis, l: COTE, h: hauteur }
}

/** Tuiles posées côte à côte, sans la marge qui les sépare dans la planche. */
function rangee(planche: HTMLImageElement, tuiles: readonly Tuile[]): HTMLCanvasElement {
  const toile = creerToile(tuiles.length * COTE, COTE)
  const ctx = toile.getContext('2d')
  if (!ctx) throw new Error('Le canevas 2D est indisponible.')
  tuiles.forEach(([colonne, ligne], i) => {
    ctx.drawImage(planche, colonne * PAS, ligne * PAS, COTE, COTE, i * COTE, 0, COTE, COTE)
  })
  return toile
}

/** Agrandit un meuble à la taille voulue en répétant sa colonne et sa ligne du milieu : les
 *  bords, les coins et les pieds gardent leurs pixels. */
function etirer(c: Crayon, source: HTMLCanvasElement, largeur: number, hauteur: number): void {
  c.ctx.imageSmoothingEnabled = false
  for (const x of decouper(source.width, largeur)) {
    for (const y of decouper(source.height, hauteur)) {
      c.ctx.drawImage(source, x.depuis, y.depuis, x.taille, y.taille, x.vers, y.vers, x.etendue, y.etendue)
    }
  }
}

interface Troncon {
  depuis: number
  taille: number
  vers: number
  etendue: number
}

/** Début, milieu d'un pixel étiré, fin : les trois tronçons d'un côté de `source` pixels porté
 *  à `cible` pixels. */
function decouper(source: number, cible: number): Troncon[] {
  const milieu = Math.floor(source / 2)
  const fin = source - milieu - 1
  return [
    { depuis: 0, taille: milieu, vers: 0, etendue: milieu },
    { depuis: milieu, taille: 1, vers: milieu, etendue: cible - source + 1 },
    { depuis: milieu + 1, taille: fin, vers: cible - fin, etendue: fin }
  ]
}
