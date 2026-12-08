// Dessin du bureau depuis l'atlas : le fond (sols, murs, tapis, décor mural) une fois pour toutes,
// puis à chaque image les meubles et les personnages triés par profondeur, et les bulles.
import type { ActiviteAgent } from '@shared/contrat'
import {
  COLONNE_CUISINE,
  HAUTEUR,
  LARGEUR,
  LIGNE_CLOISON,
  MEUBLES,
  PLACE_PATRON,
  TUILE,
  solEn,
  type Case,
  type CoteBulle,
  type Direction,
  type Meuble,
  type Sol
} from './plan'
import { HAUTEUR_PERSONNAGE, nomSprite, type Pose } from './personnages'
import {
  activiteDe,
  estArrive,
  paroleDe,
  placeDe,
  postureDe,
  type EntreeSimulation,
  type Monde,
  type Personnage
} from './simulation'
import { CONTOUR, LUEUR_H, LUEUR_L, creerToile, type Atlas, type Sprite } from './sprites'

export const LARGEUR_PX = LARGEUR * TUILE
export const HAUTEUR_PX = HAUTEUR * TUILE

function dessinerSprite(
  ctx: CanvasRenderingContext2D,
  s: Sprite | undefined,
  x: number,
  y: number
): void {
  if (s) ctx.drawImage(s.image, s.sx, s.sy, s.l, s.h, Math.round(x), Math.round(y), s.l, s.h)
}

/** Coin haut gauche d'un meuble : centré sur son emprise, posé sur son bas. */
function coinMeuble(m: Meuble, s: Sprite): { x: number; y: number } {
  return {
    x: m.x * TUILE + Math.floor((m.l * TUILE - s.l) / 2) + m.dx,
    y: (m.y + m.h) * TUILE + m.dy - s.h
  }
}

// ---------- Fond ----------

function variante(x: number, y: number): number {
  return ((x * 73856093) ^ (y * 19349663)) >>> 0
}

const SOLS_DESSINES: Partial<Record<Sol, string>> = {
  moquette: 'moquette',
  moquette_salle: 'moquette_salle',
  carrelage: 'carrelage',
  porte: 'moquette'
}

/** Teinte d'un pan de mur : la cuisine et les toilettes ont la leur. */
function zoneDuMur(x: number, y: number): string {
  return x >= COLONNE_CUISINE && y >= LIGNE_CLOISON ? 'cuisine' : 'bureau'
}

const estMur = (sol: Sol): boolean => sol === 'mur' || sol === 'face'

/** Dessine une fois les sols, les murs, les tapis et ce qui est accroché aux murs. */
export function dessinerFond(atlas: Atlas): HTMLCanvasElement {
  const toile = creerToile(LARGEUR_PX, HAUTEUR_PX)
  const ctx = toile.getContext('2d')
  if (!ctx) throw new Error('Le canevas 2D est indisponible.')
  ctx.imageSmoothingEnabled = false

  for (let y = 0; y < HAUTEUR; y++) {
    for (let x = 0; x < LARGEUR; x++) {
      const sol = solEn(x, y)
      if (sol === 'vide') continue
      const px = x * TUILE
      const py = y * TUILE
      const nomSol = SOLS_DESSINES[sol]
      if (nomSol) {
        dessinerSprite(ctx, atlas.get(`sol:${nomSol}:${variante(x, y) % 4}`), px, py)
        // Ombre portée des murs sur le sol.
        ctx.fillStyle = 'rgba(46, 28, 46, 0.13)'
        if (estMur(solEn(x, y - 1))) ctx.fillRect(px, py, TUILE, 3)
        if (estMur(solEn(x - 1, y))) ctx.fillRect(px, py, 2, TUILE)
        if (sol === 'porte') dessinerSprite(ctx, atlas.get(sol), px, py)
      } else if (sol === 'verre') {
        // La cloison vitrée se pose sur la jonction des deux sols qu'elle sépare.
        const gauche = atlas.get(`sol:${SOLS_DESSINES[solEn(x - 1, y)]}:${variante(x, y) % 4}`)
        const droite = atlas.get(`sol:${SOLS_DESSINES[solEn(x + 1, y)]}:${variante(x, y) % 4}`)
        if (gauche) ctx.drawImage(gauche.image, gauche.sx, gauche.sy, 8, 16, px, py, 8, 16)
        if (droite) ctx.drawImage(droite.image, droite.sx + 8, droite.sy, 8, 16, px + 8, py, 8, 16)
        dessinerSprite(ctx, atlas.get('verre'), px, py)
      } else if (sol === 'face') {
        const dessus = solEn(x, y - 1) === 'face'
        const dessous = solEn(x, y + 1) === 'face'
        const partie = dessus ? 'bas' : dessous ? 'haut' : 'seule'
        dessinerSprite(ctx, atlas.get(`mur:face:${partie}:${zoneDuMur(x, y)}`), px, py)
      } else {
        dessinerSprite(ctx, atlas.get('mur:dessus'), px, py)
        // Arête sombre là où le dessus du mur borde un sol.
        ctx.fillStyle = CONTOUR
        if (!estMur(solEn(x, y - 1)) && y > 0) ctx.fillRect(px, py, TUILE, 1)
        if (!estMur(solEn(x, y + 1)) && y < HAUTEUR - 1) ctx.fillRect(px, py + TUILE - 2, TUILE, 2)
        if (!estMur(solEn(x - 1, y)) && x > 0) ctx.fillRect(px, py, 1, TUILE)
        if (!estMur(solEn(x + 1, y)) && x < LARGEUR - 1) ctx.fillRect(px + TUILE - 1, py, 1, TUILE)
      }
    }
  }
  for (const couche of ['sol', 'mur'] as const) {
    if (couche === 'mur') dessinerLumiere(ctx)
    for (const m of MEUBLES) {
      if (m.couche !== couche) continue
      const s = atlas.get(m.sprite)
      if (!s) continue
      const { x, y } = coinMeuble(m, s)
      dessinerSprite(ctx, s, x, y)
    }
  }
  return toile
}

/** Le soleil entre par les fenêtres du mur du haut et dessine des taches claires au sol. */
function dessinerLumiere(ctx: CanvasRenderingContext2D): void {
  for (const m of MEUBLES) {
    if (!m.sprite.startsWith('fenetre')) continue
    const x0 = m.x * TUILE + 4
    const largeur = m.l * TUILE - 8
    const y0 = (m.y + 1) * TUILE
    for (let i = 0; i < 40; i++) {
      const opacite = 0.16 * (1 - i / 40)
      ctx.fillStyle = `rgba(255, 236, 190, ${opacite.toFixed(3)})`
      ctx.fillRect(x0 + Math.floor(i / 2), y0 + i, largeur, 1)
    }
  }
}

// ---------- Personnages ----------

/** Décalage du dessin d'un personnage assis, pour qu'il paraisse posé sur son siège. Derrière
 *  un bureau ou une table, il descend jusqu'au plateau, qui lui cache les jambes. */
function decalageAssis(direction: Direction, derriereUnPlateau: boolean): { x: number; y: number } {
  switch (direction) {
    case 'bas':
      return { x: 0, y: derriereUnPlateau ? 6 : 2 }
    case 'haut':
      return { x: 0, y: -1 }
    case 'droite':
      return { x: 1, y: 1 }
    case 'gauche':
      return { x: -1, y: 1 }
  }
}

/** Coin haut gauche du sprite d'un personnage, en pixels du plan. */
export function coinPersonnage(
  x: number,
  y: number,
  direction: Direction,
  assis: boolean,
  derriereUnPlateau = false
): { x: number; y: number } {
  const d = assis ? decalageAssis(direction, derriereUnPlateau) : { x: 0, y: 0 }
  return {
    x: Math.round(x * TUILE) + d.x,
    y: Math.round(y * TUILE) + TUILE - HAUTEUR_PERSONNAGE + d.y
  }
}

/** Ancre des étiquettes d'un personnage : le haut de sa tête, au milieu. */
export interface Ancre {
  x: number
  y: number
  cote: CoteBulle
  /** Prénom descendu d'un cran, sur une place collée à une autre. */
  etiquetteDecalee: boolean
}

/** Places où l'on s'assoit face à un plateau (bureau, table de réunion). */
const PLACES_A_PLATEAU: ReadonlySet<string> = new Set(['poste', 'reunion', 'patron'])

function coinDe(p: Personnage): { x: number; y: number } {
  const place = placeDe(p)
  return coinPersonnage(
    p.x,
    p.y,
    p.direction,
    postureDe(p) === 'assis',
    place !== null && PLACES_A_PLATEAU.has(place.genre)
  )
}

export function ancrePersonnage(p: Personnage): Ancre {
  const coin = coinDe(p)
  const place = placeDe(p)
  const arrive = place !== null && estArrive(p)
  return {
    x: coin.x + 8,
    y: coin.y + 2,
    cote: arrive ? place.bulle : 'centre',
    etiquetteDecalee: arrive && place.etiquetteDecalee === true
  }
}

export function ancrePatron(): Ancre {
  const coin = coinPersonnage(PLACE_PATRON.x, PLACE_PATRON.y, 'bas', true, true)
  return { x: coin.x + 8, y: coin.y + 2, cote: 'centre', etiquetteDecalee: false }
}

/** Décalage propre à chaque agent, pour que tous ne clignent pas ou ne tapent pas en même temps. */
function phase(agentId: string): number {
  let h = 7
  for (let i = 0; i < agentId.length; i++) h = (h * 31 + agentId.charCodeAt(i)) >>> 0
  return h % 10_000
}

/** Un agent libre assis prend sa tasse ce temps-là, une fois par cycle ; le reste du cycle,
 *  il est adossé, les mains derrière la tête. */
const CYCLE_DU_LIBRE_MS = 16_000
const GORGEE_MS = 3_500
/** Places où l'on se tient debout une tasse à la main. */
const PLACES_A_TASSE: ReadonlySet<string> = new Set(['cafe', 'frigo', 'fontaine', 'detente_debout'])

/** Ce que fait le personnage, de façon visible même en tout petit : celui qui travaille tape au
 *  clavier ; celui qui est libre s'adosse ou boit un café. */
function poseDe(
  p: Personnage,
  activite: ActiviteAgent,
  temps: number,
  mouvementReduit: boolean
): Pose {
  const posture = postureDe(p)
  const t = temps + phase(p.agentId)
  if (posture === 'marche') return `marche${Math.floor(p.distance * 4) % 4}` as Pose
  const cligne = p.direction === 'bas' && t % 4300 < 130
  const genre = placeDe(p)?.genre
  const libre = activite === 'libre'
  if (posture === 'assis') {
    if (activite === 'travaille' && genre === 'poste') {
      // Les mains restent sur le clavier sans animation.
      if (mouvementReduit) return 'tape0'
      // Frappe par rafales, avec de courtes pauses pour relire.
      const enRafale = Math.sin(t / 700) + Math.sin(t / 1900) > -0.7
      if (enRafale) return Math.floor(t / 130) % 2 === 0 ? 'tape0' : 'tape1'
    }
    if (libre && (genre === 'poste' || genre === 'detente')) {
      const gorgee = !mouvementReduit && t % CYCLE_DU_LIBRE_MS < GORGEE_MS
      return gorgee ? 'tasse' : 'adosse'
    }
    return cligne ? 'assis-cligne' : 'assis'
  }
  if (libre && genre !== undefined && PLACES_A_TASSE.has(genre)) return 'debout-tasse'
  return cligne ? 'debout-cligne' : 'debout'
}

// ---------- Scène ----------

/** Côté où se tient qui regarde chaque sorte d'écran : sa lueur penche vers lui, pour qu'on
 *  sache lequel de deux voisins d'une grappe travaille. */
const VERS_QUI_REGARDE: Readonly<Record<string, Case>> = {
  'ecran:face': { x: 0, y: 1 },
  'ecran:dos': { x: 0, y: -1 },
  'ecran:cote:droite': { x: -1, y: 0 },
  'ecran:cote:gauche': { x: 1, y: 0 }
}
const DECALAGE_LUEUR = 7

export interface Scene {
  monde: Monde
  entree: EntreeSimulation
  /** Clé d'apparence de chaque agent, et celle du patron. */
  apparences: ReadonlyMap<string, string>
  apparencePatron: string
  /** Agent qui parle en réunion, s'il y en a un. */
  orateur: string | null
  /** Dessine une petite bulle au-dessus de qui parle à un collègue : pour la miniature, où le
   *  texte de la phrase ne s'affiche pas. */
  bullesDeParole: boolean
  maintenant: Date
}

interface Element {
  profondeur: number
  dessiner: () => void
}

export function dessinerScene(
  ctx: CanvasRenderingContext2D,
  atlas: Atlas,
  fond: HTMLCanvasElement,
  scene: Scene
): void {
  const { monde, entree } = scene
  const reduit = entree.mouvementReduit
  ctx.imageSmoothingEnabled = false
  ctx.clearRect(0, 0, LARGEUR_PX, HAUTEUR_PX)
  ctx.drawImage(fond, 0, 0)

  const postesAllumes = new Set<number>()
  for (const p of monde.personnages) {
    const place = placeDe(p)
    if (place?.genre === 'poste' && estArrive(p) && activiteDe(entree, p.agentId) === 'travaille') {
      postesAllumes.add(place.poste ?? -1)
    }
  }

  const elements: Element[] = []
  /** Coin de la lueur de chaque écran allumé. */
  const lueurs: { x: number; y: number }[] = []
  for (const m of MEUBLES) {
    if (m.couche !== 'objet') continue
    let nom = m.sprite
    if (m.ecranDuPoste !== undefined) {
      const allume = postesAllumes.has(m.ecranDuPoste)
      const defile = reduit ? 0 : Math.floor(monde.temps / 450 + m.ecranDuPoste) % 3
      nom = allume ? `${m.sprite}:allume:${defile}` : `${m.sprite}:eteint`
    }
    const s = atlas.get(nom)
    if (!s) continue
    const { x, y } = coinMeuble(m, s)
    if (m.ecranDuPoste !== undefined && postesAllumes.has(m.ecranDuPoste)) {
      const vers = VERS_QUI_REGARDE[m.sprite] ?? { x: 0, y: 0 }
      lueurs.push({
        x: x + (s.l - LUEUR_L) / 2 + vers.x * DECALAGE_LUEUR,
        y: y + (s.h - LUEUR_H) / 2 + vers.y * DECALAGE_LUEUR
      })
    }
    elements.push({
      profondeur: (m.y + m.h) * TUILE + m.profondeur,
      dessiner: () => dessinerSprite(ctx, s, x, y)
    })
  }

  for (const p of monde.personnages) {
    const apparence = scene.apparences.get(p.agentId)
    if (!apparence) continue
    const activite = activiteDe(entree, p.agentId)
    const posture = postureDe(p)
    const coin = coinDe(p)
    const pose = poseDe(p, activite, monde.temps, reduit)
    const opacite = Math.min(1, (monde.temps - p.apparuA) / 350)
    elements.push({
      profondeur: (p.y + 1) * TUILE,
      dessiner: () => {
        ctx.globalAlpha = opacite
        if (posture !== 'assis') dessinerSprite(ctx, atlas.get('ombre'), coin.x + 2, coin.y + 21)
        dessinerSprite(ctx, atlas.get(nomSprite(apparence, p.direction, pose)), coin.x, coin.y)
        ctx.globalAlpha = 1
      }
    })
  }

  const coinPatron = coinPersonnage(PLACE_PATRON.x, PLACE_PATRON.y, 'bas', true, true)
  const tPatron = monde.temps + 1234
  const posePatron: Pose = tPatron % 5100 < 140 ? 'assis-cligne' : 'assis'
  elements.push({
    profondeur: (PLACE_PATRON.y + 1) * TUILE,
    dessiner: () =>
      dessinerSprite(
        ctx,
        atlas.get(nomSprite(scene.apparencePatron, 'bas', posePatron)),
        coinPatron.x,
        coinPatron.y
      )
  })

  elements.sort((a, b) => a.profondeur - b.profondeur)
  for (const e of elements) e.dessiner()

  // La lumière des écrans allumés éclaire le plateau et le visage de qui travaille : c'est ce
  // qui distingue un agent occupé, même dans l'incrustation.
  const lueur = atlas.get('lueur:ecran')
  for (const { x, y } of lueurs) dessinerSprite(ctx, lueur, x, y)

  dessinerHorloge(ctx, atlas, scene.maintenant)

  // Bulles par-dessus tout : « ! » pour qui attend un accord, « … » pour qui parle en réunion.
  for (const p of monde.personnages) {
    const ancre = ancrePersonnage(p)
    if (activiteDe(entree, p.agentId) === 'attend_accord') {
      const saut = reduit ? 0 : Math.floor((monde.temps + phase(p.agentId)) / 420) % 2
      dessinerSprite(ctx, atlas.get('bulle:attente'), ancre.x - 5, ancre.y - 17 - saut)
    } else if (
      p.agentId === scene.orateur ||
      (scene.bullesDeParole && paroleDe(monde, p.agentId) !== null)
    ) {
      dessinerSprite(ctx, atlas.get('bulle:parole'), ancre.x - 2, ancre.y - 11)
    }
  }
}

function dessinerHorloge(ctx: CanvasRenderingContext2D, atlas: Atlas, maintenant: Date): void {
  const horloge = MEUBLES.find((m) => m.sprite === 'horloge')
  const s = atlas.get('horloge')
  if (!horloge || !s) return
  const coin = coinMeuble(horloge, s)
  const cx = coin.x + 7
  const cy = coin.y + 7
  const minutes = maintenant.getMinutes() + maintenant.getSeconds() / 60
  const heures = (maintenant.getHours() % 12) + minutes / 60
  aiguille(ctx, cx, cy, (heures / 12) * Math.PI * 2, 3, '#2b2530')
  aiguille(ctx, cx, cy, (minutes / 60) * Math.PI * 2, 5, '#2b2530')
  aiguille(ctx, cx, cy, (maintenant.getSeconds() / 60) * Math.PI * 2, 5, '#d0453c')
  ctx.fillStyle = '#2b2530'
  ctx.fillRect(cx, cy, 1, 1)
}

/** Trace une aiguille pixel par pixel, sans anticrénelage. */
function aiguille(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  angle: number,
  longueur: number,
  couleur: string
): void {
  ctx.fillStyle = couleur
  for (let i = 1; i <= longueur; i++) {
    const x = Math.round(cx + Math.sin(angle) * i)
    const y = Math.round(cy - Math.cos(angle) * i)
    ctx.fillRect(x, y, 1, 1)
  }
}
