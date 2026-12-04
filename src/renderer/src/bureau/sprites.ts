// L'atlas du bureau et le générateur qui le remplit en dessinant chaque sprite par le code.
//
// L'atlas est une simple table « nom → image prête à dessiner ». Un pack de sprites pourra le
// remplir à la place de ce générateur : il suffit de poser, sous les mêmes noms, des régions
// d'images chargées (voir `genererDecor` et, pour les personnages, `personnages.ts`).

export interface Sprite {
  image: CanvasImageSource
  /** Région de l'image : coin haut gauche, largeur et hauteur en pixels. */
  sx: number
  sy: number
  l: number
  h: number
}

export type Atlas = Map<string, Sprite>

// ---------- Outils de dessin ----------

export function creerToile(l: number, h: number): HTMLCanvasElement {
  const toile = document.createElement('canvas')
  toile.width = l
  toile.height = h
  return toile
}

/** Pinceau au pixel près sur une toile ; toutes les coordonnées sont entières. */
export class Crayon {
  readonly ctx: CanvasRenderingContext2D

  constructor(readonly toile: HTMLCanvasElement) {
    const ctx = toile.getContext('2d')
    if (!ctx) throw new Error('Le canevas 2D est indisponible.')
    this.ctx = ctx
  }

  r(x: number, y: number, l: number, h: number, couleur: string): void {
    if (l <= 0 || h <= 0) return
    this.ctx.fillStyle = couleur
    this.ctx.fillRect(x, y, l, h)
  }

  p(x: number, y: number, couleur: string): void {
    this.r(x, y, 1, 1, couleur)
  }

  /** Dessine un modèle en caractères : chaque lettre est une couleur de la palette, le point
   *  et l'espace sont transparents. */
  modele(lignes: readonly string[], palette: Record<string, string>, ox = 0, oy = 0): void {
    lignes.forEach((ligne, y) => {
      for (let x = 0; x < ligne.length; x++) {
        const couleur = palette[ligne[x]]
        if (couleur) this.p(ox + x, oy + y, couleur)
      }
    })
  }

  /** Rectangle plein bordé d'un contour d'un pixel. */
  boite(x: number, y: number, l: number, h: number, fond: string, contour: string): void {
    this.r(x, y, l, h, contour)
    this.r(x + 1, y + 1, l - 2, h - 2, fond)
  }

  /** Rectangle aux coins arrondis d'un pixel. */
  arrondi(x: number, y: number, l: number, h: number, couleur: string): void {
    this.r(x + 1, y, l - 2, h, couleur)
    this.r(x, y + 1, l, h - 2, couleur)
  }
}

export function ajouter(
  atlas: Atlas,
  nom: string,
  l: number,
  h: number,
  dessin: (c: Crayon) => void
): void {
  const toile = creerToile(l, h)
  dessin(new Crayon(toile))
  atlas.set(nom, { image: toile, sx: 0, sy: 0, l, h })
}

/** Ajoute le reflet horizontal d'un sprite existant sous un autre nom. */
export function ajouterMiroir(atlas: Atlas, source: string, nom: string): void {
  const s = atlas.get(source)
  if (!s) return
  ajouter(atlas, nom, s.l, s.h, (c) => {
    c.ctx.translate(s.l, 0)
    c.ctx.scale(-1, 1)
    c.ctx.drawImage(s.image, s.sx, s.sy, s.l, s.h, 0, 0, s.l, s.h)
  })
}

/** Hasard reproductible : le même décor à chaque ouverture. */
export function hasard(graine: number): () => number {
  let a = graine >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function choisir<T>(liste: readonly T[], alea: () => number): T {
  return liste[Math.floor(alea() * liste.length) % liste.length]
}

/** Mélange deux couleurs `#rrggbb` ; `t = 0` rend la première. */
export function melanger(a: string, b: string, t: number): string {
  const va = parseInt(a.slice(1), 16)
  const vb = parseInt(b.slice(1), 16)
  const canal = (decalage: number): number => {
    const ca = (va >> decalage) & 255
    const cb = (vb >> decalage) & 255
    return Math.round(ca + (cb - ca) * t)
  }
  return `#${((1 << 24) | (canal(16) << 16) | (canal(8) << 8) | canal(0)).toString(16).slice(1)}`
}

export const assombrir = (c: string, t: number): string => melanger(c, '#1e1424', t)
export const eclaircir = (c: string, t: number): string => melanger(c, '#ffffff', t)

// ---------- Palette du décor ----------

/** Contour commun aux meubles et aux personnages : un brun violacé, plus doux que le noir. */
export const CONTOUR = '#2e2433'

const BOIS = {
  clair: '#d9a86c',
  moyen: '#b98250',
  fonce: '#8a5a36',
  tres_fonce: '#5e3b24'
}

const LIVRES = [
  '#b5483c',
  '#3f6e8f',
  '#d6a840',
  '#5e8c4a',
  '#8a5a9b',
  '#e6dcc4',
  '#2f4f5f',
  '#c7773a',
  '#7b3f4f',
  '#4f8a87'
]

// ---------- Sols ----------

function solParquet(atlas: Atlas, nom: string, variante: number): void {
  const tons = ['#c8915c', '#c28a56', '#cc9862', '#c58d59']
  const alea = hasard(100 + variante)
  ajouter(atlas, nom, 16, 16, (c) => {
    for (let rang = 0; rang < 4; rang++) {
      const y = rang * 4
      const joint = Math.floor(alea() * 14) + 1
      const gauche = choisir(tons, alea)
      const droite = choisir(tons, alea)
      c.r(0, y, joint, 3, gauche)
      c.r(joint, y, 16 - joint, 3, droite)
      c.r(0, y, 16, 1, '#d4a06a')
      c.r(joint, y, 1, 3, '#a8734a')
      c.r(0, y + 3, 16, 1, '#a46e46')
      if (alea() < 0.7) c.p(Math.floor(alea() * 16), y + 1 + Math.floor(alea() * 2), '#b67f4e')
      if (alea() < 0.4) c.r(Math.floor(alea() * 12), y + 2, 3, 1, '#bc8553')
    }
  })
}

function solParquetPatron(atlas: Atlas, nom: string, variante: number): void {
  // Point de Hongrie : des lames courtes en chevrons, plus sombres que l'open space.
  const tons = ['#8d5a39', '#855334', '#93603e']
  const alea = hasard(200 + variante)
  ajouter(atlas, nom, 16, 16, (c) => {
    c.r(0, 0, 16, 16, '#6a4129')
    for (let bande = 0; bande < 2; bande++) {
      for (let i = 0; i < 4; i++) {
        const ton = choisir(tons, alea)
        const x0 = bande * 8
        const y0 = i * 4
        for (let k = 0; k < 3; k++) {
          const dx = bande === 0 ? k : 2 - k
          c.r(x0 + dx, y0 + k, 6, 1, ton)
        }
        c.r(x0 + (bande === 0 ? 0 : 2), y0, 5, 1, eclaircir(ton, 0.12))
      }
    }
  })
}

function solMoquette(atlas: Atlas, nom: string, variante: number): void {
  const alea = hasard(300 + variante)
  ajouter(atlas, nom, 16, 16, (c) => {
    c.r(0, 0, 16, 16, '#7d90a0')
    for (let y = 0; y < 16; y += 4) {
      for (let x = (y / 4) % 2 === 0 ? 0 : 2; x < 16; x += 4) c.p(x, y, '#8799a8')
    }
    for (let i = 0; i < 6; i++) {
      c.p(Math.floor(alea() * 16), Math.floor(alea() * 16), alea() < 0.5 ? '#73879a' : '#8a9cab')
    }
  })
}

function solCarrelage(atlas: Atlas, nom: string): void {
  ajouter(atlas, nom, 16, 16, (c) => {
    for (let i = 0; i < 2; i++) {
      for (let j = 0; j < 2; j++) {
        const clair = (i + j) % 2 === 0
        const fond = clair ? '#efe4cd' : '#e0cfae'
        c.r(i * 8, j * 8, 8, 8, fond)
        c.r(i * 8, j * 8, 7, 1, eclaircir(fond, 0.35))
        c.r(i * 8 + 7, j * 8, 1, 8, '#cdb894')
        c.r(i * 8, j * 8 + 7, 8, 1, '#cdb894')
      }
    }
  })
}

// ---------- Murs ----------

interface TeinteMur {
  mur: string
  lambris: string
}

const TEINTES_MUR: Record<string, TeinteMur> = {
  open: { mur: '#efe5d3', lambris: '#c49a6a' },
  patron: { mur: '#d5dfcb', lambris: '#8a5a3a' },
  reunion: { mur: '#dbe3e8', lambris: '#9db0bf' },
  detente: { mur: '#f3dcc2', lambris: '#c98d5e' }
}

export const DESSUS_MUR = '#4a3f52'

function murs(atlas: Atlas): void {
  for (const [zone, t] of Object.entries(TEINTES_MUR)) {
    const ombre = assombrir(t.mur, 0.08)
    const lambrisOmbre = assombrir(t.lambris, 0.18)
    const lambris = (c: Crayon, y: number, h: number): void => {
      c.r(0, y, 16, 1, eclaircir(t.lambris, 0.25))
      c.r(0, y + 1, 16, h - 1, t.lambris)
      for (let x = 3; x < 16; x += 8) c.r(x, y + 2, 1, h - 3, lambrisOmbre)
      c.r(0, y + h - 1, 16, 1, lambrisOmbre)
    }
    const plinthe = (c: Crayon): void => {
      c.r(0, 14, 16, 1, '#6b4a33')
      c.r(0, 15, 16, 1, '#4e3424')
    }
    // Partie haute d'un mur de deux cases : le dessus du mur, puis le mur.
    ajouter(atlas, `mur:face:haut:${zone}`, 16, 16, (c) => {
      c.r(0, 0, 16, 16, t.mur)
      c.r(0, 0, 16, 4, DESSUS_MUR)
      c.r(0, 3, 16, 1, CONTOUR)
      c.r(0, 4, 16, 1, ombre)
      for (let x = 0; x < 16; x += 4) c.p(x + 1, 9, ombre)
    })
    ajouter(atlas, `mur:face:bas:${zone}`, 16, 16, (c) => {
      c.r(0, 0, 16, 16, t.mur)
      for (let x = 0; x < 16; x += 4) c.p(x + 3, 2, ombre)
      lambris(c, 6, 8)
      plinthe(c)
    })
    // Mur d'une seule case sous un dessus de mur.
    ajouter(atlas, `mur:face:seule:${zone}`, 16, 16, (c) => {
      c.r(0, 0, 16, 16, t.mur)
      c.r(0, 0, 16, 1, ombre)
      lambris(c, 8, 6)
      plinthe(c)
    })
  }
  ajouter(atlas, 'mur:dessus', 16, 16, (c) => {
    c.r(0, 0, 16, 16, DESSUS_MUR)
    c.p(4, 5, '#544859')
    c.p(11, 10, '#544859')
  })
  // Cloison vitrée vue de dessus : montants, verre bleuté et un reflet.
  ajouter(atlas, 'verre', 16, 16, (c) => {
    c.r(10, 0, 3, 16, 'rgba(40, 30, 50, 0.12)')
    c.r(5, 0, 6, 16, '#5d6575')
    c.r(6, 0, 4, 16, '#a9d3e6')
    c.r(7, 0, 1, 16, '#d8eef7')
    c.r(5, 0, 6, 2, '#4a5160')
  })
  ajouter(atlas, 'porte_vitree', 16, 16, (c) => {
    c.r(5, 0, 6, 3, '#4a5160')
    c.r(5, 13, 6, 3, '#4a5160')
    // Battant ouvert, rabattu contre la cloison.
    c.r(11, 3, 2, 10, 'rgba(169, 211, 230, 0.85)')
    c.r(11, 3, 1, 10, '#5d6575')
  })
  ajouter(atlas, 'porte', 16, 16, (c) => {
    // Seuil de la porte, et le battant ouvert rabattu contre le mur, côté couloir.
    c.r(5, 0, 6, 16, '#a88a66')
    c.r(5, 0, 1, 16, '#c9ab86')
    c.r(10, 0, 1, 16, '#8a6d4d')
    c.r(11, 1, 3, 12, CONTOUR)
    c.r(12, 2, 1, 10, '#b07d4f')
    c.p(12, 7, '#e0c58f')
  })
}

// ---------- Décor mural ----------

function fenetre(c: Crayon, l: number, h: number, carreaux: number): void {
  // Cadre de bois, montants blancs, ciel du jour et cimes d'arbres, appui de fenêtre.
  c.boite(1, 0, l - 2, h - 3, '#f3ede2', '#6e5a48')
  const vx = 3
  const vy = 2
  const vl = l - 6
  const vh = h - 8
  for (let y = 0; y < vh; y++) {
    const t = y / vh
    c.r(vx, vy + y, vl, 1, melanger('#86bfe3', '#cfe8f4', t))
  }
  const alea = hasard(l * 31 + h)
  for (let i = 0; i < 2; i++) {
    const nx = vx + 2 + Math.floor(alea() * (vl - 10))
    const ny = vy + 1 + Math.floor(alea() * 4)
    c.r(nx, ny + 1, 7, 2, '#f7fbfd')
    c.r(nx + 2, ny, 3, 1, '#f7fbfd')
  }
  // Silhouette d'arbres et d'immeubles au loin.
  for (let x = 0; x < vl; x++) {
    const haut = 3 + Math.round(1.5 * Math.sin(x * 0.9 + l) + Math.sin(x * 0.37))
    c.r(vx + x, vy + vh - haut, 1, haut, x % 7 < 4 ? '#7fae6a' : '#6b9a5a')
  }
  c.r(vx + 4, vy + vh - 7, 3, 7, '#b8c3cf')
  c.r(vx + 4, vy + vh - 7, 3, 1, '#9aa7b5')
  c.r(vx + vl - 9, vy + vh - 6, 4, 6, '#c9cfd6')
  for (let i = 1; i < carreaux; i++) {
    const x = vx + Math.round((vl * i) / carreaux) - 1
    c.r(x, vy, 2, vh, '#f3ede2')
  }
  c.r(vx, vy + Math.floor(vh / 2) - 1, vl, 1, '#f3ede2')
  // Reflet en diagonale.
  for (let k = 0; k < 4; k++) c.p(vx + 3 + k, vy + vh - 3 - k, 'rgba(255,255,255,0.55)')
  // Appui.
  c.r(0, h - 3, l, 2, '#f7f2e9')
  c.r(0, h - 1, l, 1, '#bfb2a0')
}

function decorMural(atlas: Atlas): void {
  ajouter(atlas, 'fenetre', 32, 26, (c) => fenetre(c, 32, 26, 2))
  ajouter(atlas, 'fenetre:large', 48, 26, (c) => fenetre(c, 48, 26, 3))

  ajouter(atlas, 'horloge', 14, 14, (c) => {
    c.modele(
      [
        '....kkkkkk....',
        '..kkbbbbbbkk..',
        '.kbbwwwwwwbbk.',
        '.kbwwwwdwwwbk.',
        'kbwwwwwwwwwwbk',
        'kbwwwwwwwwwwbk',
        'kbwdwwwwwwdwbk',
        'kbwwwwwwwwwwbk',
        'kbwwwwwwwwwwbk',
        'kbwwwwwwwwwwbk',
        '.kbwwwwdwwwbk.',
        '.kbbwwwwwwbbk.',
        '..kkbbbbbbkk..',
        '....kkkkkk....'
      ],
      { k: CONTOUR, b: '#8c6446', w: '#fbf8f0', d: '#7a7080' }
    )
  })

  ajouter(atlas, 'tableau:1', 24, 16, (c) => {
    c.boite(0, 0, 24, 16, '#f6f1e7', '#3b3140')
    c.r(2, 2, 20, 12, '#f2d7b6')
    c.r(2, 9, 20, 5, '#e48a5c')
    c.r(2, 12, 20, 2, '#b85a48')
    c.modele(['..sss..', '.sssss.', 'sssssss', 'sssssss'], { s: '#f4b942' }, 9, 5)
    c.r(4, 4, 3, 1, '#ffffff')
  })
  ajouter(atlas, 'tableau:2', 24, 16, (c) => {
    c.boite(0, 0, 24, 16, '#f6f1e7', '#3b3140')
    c.r(2, 2, 9, 12, '#3f6e8f')
    c.r(11, 2, 11, 6, '#f2c14e')
    c.r(11, 8, 6, 6, '#e8e1d4')
    c.r(17, 8, 5, 6, '#c9584a')
    c.r(10, 2, 1, 12, '#2b2530')
    c.r(11, 8, 11, 1, '#2b2530')
    c.r(17, 8, 1, 6, '#2b2530')
  })
  ajouter(atlas, 'tableau:3', 14, 18, (c) => {
    c.boite(0, 0, 14, 18, '#eef0e6', '#3b3140')
    c.modele(
      [
        '....gg..',
        '...gGg..',
        '..gGgg.g',
        '.gGggggG',
        '..ggGgg.',
        '...ggg..',
        '....t...',
        '....t...'
      ],
      { g: '#5e8c4a', G: '#86b56a', t: '#7a5236' },
      3,
      4
    )
  })
  ajouter(atlas, 'tableau:4', 28, 15, (c) => {
    // Tableau de liège du coin cuisine, avec des notes épinglées.
    c.boite(0, 0, 28, 15, '#c99a62', '#6b4a33')
    c.r(1, 1, 26, 1, '#d9ad78')
    const notes = ['#f7e27a', '#9fd3e8', '#f4a6a0', '#b7e0a4', '#ffffff']
    const places = [
      [3, 3],
      [10, 2],
      [17, 4],
      [5, 8],
      [13, 8],
      [21, 8]
    ]
    places.forEach(([x, y], i) => {
      c.r(x, y, 5, 5, notes[i % notes.length])
      c.r(x + 1, y + 2, 3, 1, 'rgba(60,50,60,0.35)')
      c.p(x + 2, y, '#c9473f')
    })
  })
  ajouter(atlas, 'diplome', 10, 13, (c) => {
    c.boite(0, 0, 10, 13, '#f8f3e4', '#7a5a2a')
    c.r(1, 1, 8, 1, '#c9a45c')
    c.r(2, 3, 6, 1, '#8b8178')
    c.r(2, 5, 6, 1, '#b5aca2')
    c.r(2, 7, 4, 1, '#b5aca2')
    c.r(6, 8, 2, 2, '#c9473f')
  })

  ajouter(atlas, 'tableau-blanc', 64, 15, (c) => {
    c.boite(0, 0, 64, 13, '#fbfbf7', '#5d6168')
    c.r(1, 1, 62, 1, '#c9cdd2')
    // Un graphique, une flèche, des cases et des lignes de texte.
    c.r(4, 4, 1, 6, '#3d6fb0')
    c.r(4, 9, 14, 1, '#3d6fb0')
    const courbe = [8, 8, 7, 7, 6, 5, 6, 4, 4, 3, 3]
    courbe.forEach((y, i) => c.p(6 + i, y, '#d0453c'))
    c.boite(23, 3, 8, 5, '#fbfbf7', '#3f8a4f')
    c.boite(37, 3, 8, 5, '#fbfbf7', '#3f8a4f')
    c.r(31, 5, 6, 1, '#3d6fb0')
    c.p(35, 4, '#3d6fb0')
    c.p(35, 6, '#3d6fb0')
    c.r(24, 9, 18, 1, '#a0a4aa')
    for (let y = 3; y < 10; y += 2) c.r(49, y, 4 + ((y * 7) % 9), 1, '#8b9096')
    c.r(1, 12, 62, 1, '#9aa0a6')
    // Rebord et feutres.
    c.r(6, 13, 52, 2, '#8d9399')
    c.r(10, 13, 3, 1, '#d0453c')
    c.r(15, 13, 3, 1, '#3d6fb0')
    c.r(20, 13, 3, 1, '#3f8a4f')
    c.r(44, 13, 4, 1, '#eceef0')
  })
}

// ---------- Mobilier ----------

function etagere(c: Crayon, l: number, h: number, graine: number): void {
  // Bibliothèque vue de face : montants, quatre rayons garnis de livres et quelques objets.
  const alea = hasard(graine)
  c.boite(0, 0, l, h, BOIS.fonce, CONTOUR)
  c.r(1, 1, l - 2, 2, BOIS.moyen)
  c.r(1, 1, l - 2, 1, BOIS.clair)
  const rayons = 4
  const hauteurRayon = Math.floor((h - 6) / rayons)
  for (let i = 0; i < rayons; i++) {
    const y = 3 + i * hauteurRayon
    c.r(2, y, l - 4, hauteurRayon - 1, '#4a2f1f')
    c.r(1, y + hauteurRayon - 1, l - 2, 1, BOIS.moyen)
    let x = 2
    while (x < l - 3) {
      const r = alea()
      if (r < 0.1 && x < l - 8) {
        // Une petite plante ou un vase entre les livres.
        c.r(x + 1, y + hauteurRayon - 4, 3, 3, '#c0693f')
        c.r(x, y + hauteurRayon - 7, 5, 3, '#5e8c4a')
        c.p(x + 2, y + hauteurRayon - 8, '#7fae5a')
        x += 6
        continue
      }
      if (r < 0.18) {
        x += 2
        continue
      }
      const largeur = alea() < 0.3 ? 3 : 2
      const haut = hauteurRayon - 2 - Math.floor(alea() * 3)
      const couleur = choisir(LIVRES, alea)
      c.r(x, y + hauteurRayon - 1 - haut, largeur, haut, couleur)
      c.r(x, y + hauteurRayon - 1 - haut, 1, haut, eclaircir(couleur, 0.18))
      if (haut > 4) c.r(x, y + hauteurRayon - 1 - haut + 2, largeur, 1, assombrir(couleur, 0.3))
      x += largeur
    }
  }
  c.r(1, h - 3, l - 2, 2, BOIS.tres_fonce)
}

function plantes(atlas: Atlas): void {
  const feuilles = { k: '#24432a', g: '#3f7a3a', G: '#5f9e4a', v: '#83bf5c', t: '#6b4a2e' }
  ajouter(atlas, 'plante:haute', 16, 30, (c) => {
    c.modele(
      [
        '......kk........',
        '.....kGGk..kk...',
        '..kk.kGvGkkGGk..',
        '.kGGkkGGgkGvGk..',
        '.kGvGkgGgGGGk...',
        '..kGgGkgGgGk.kk.',
        '...kGgGgkgGkkGGk',
        '.kkkkgGgGgkGGvGk',
        'kGGvGkggGgGGgGk.',
        'kGgGGGkgGgGgGk..',
        '.kgGgGgkgggGk...',
        '..kkgGggGgGgkk..',
        '.kGGkkgGgggkGGk.',
        'kGvGGgkggGkGvGGk',
        'kgGgGGgkgkGGgGk.',
        '.kkgggGgtkgggk..',
        '...kkkkgtgkkk...',
        '.......ktk......',
        '.......ktk......'
      ],
      feuilles
    )
    // Pot en terre cuite.
    c.modele(
      [
        '..kkkkkkkkkkkk..',
        '..krrrrrrrrrrk..',
        '..kRRRRRRRRRRk..',
        '...kccccccccck..',
        '...kcCccccccdk..',
        '...kcCccccccdk..',
        '...kccccccccdk..',
        '....kccccccdk...',
        '....kddddddddk..',
        '.....kkkkkkkk...',
        '................'
      ].map((l) => l.slice(0, 16)),
      { k: CONTOUR, r: '#d98a5c', R: '#4a3426', c: '#c0693f', C: '#d68457', d: '#9c5230' },
      0,
      19
    )
  })
  ajouter(atlas, 'plante:buisson', 16, 22, (c) => {
    c.modele(
      [
        '....kkkkkk......',
        '..kkGGvGGGkk....',
        '.kGGvGGgGvGGk...',
        'kGvGGgGGGGgGGk..',
        'kGGgGGvGGgGGvGk.',
        'kgGGGgGGgGGGGgk.',
        '.kGgGGGgGGvGgGk.',
        '.kggGgGGgGGgGk..',
        '..kkgggGgggkk...',
        '....kkkkkkk.....'
      ],
      feuilles,
      0,
      2
    )
    c.modele(
      [
        '...kkkkkkkkkk...',
        '...kwwwwwwwwk...',
        '...kWWWWWWWWk...',
        '....kwwwwwwk....',
        '....kwwwwwwk....',
        '....kWwwwwwk....',
        '.....kkkkkk.....'
      ],
      { k: CONTOUR, w: '#eef0f0', W: '#c9ced2' },
      0,
      13
    )
  })
  ajouter(atlas, 'plante:petite', 8, 9, (c) => {
    c.modele(
      [
        '.kk.kk..',
        'kGvkGGk.',
        'kgGGvGk.',
        '.kGgGk..',
        '..kkk...',
        '.kcccck.',
        '.kcCcck.',
        '..kkkk..'
      ],
      { ...feuilles, c: '#c0693f', C: '#d68457' },
      0,
      1
    )
  })
}

/** Écran d'un poste. Vu de face (on voit l'écran) ou de dos (on voit la coque). */
function ecrans(atlas: Atlas): void {
  const pied = (c: Crayon): void => {
    c.r(6, 9, 2, 2, '#555b66')
    c.r(4, 11, 6, 1, '#3c414b')
  }
  ajouter(atlas, 'ecran:face:eteint', 14, 12, (c) => {
    c.boite(0, 0, 14, 9, '#3a3f4b', CONTOUR)
    c.r(2, 2, 10, 5, '#2f3846')
    for (let k = 0; k < 3; k++) c.p(3 + k, 5 - k, '#465469')
    pied(c)
  })
  const lignes = [
    [0, 6, '#7cc6e8'],
    [1, 4, '#f0c674'],
    [2, 7, '#a8d8a0'],
    [0, 3, '#e88c8c'],
    [1, 5, '#7cc6e8'],
    [2, 4, '#c3a6e8'],
    [1, 6, '#f0c674']
  ] as const
  for (let image = 0; image < 3; image++) {
    ajouter(atlas, `ecran:face:allume:${image}`, 14, 12, (c) => {
      c.boite(0, 0, 14, 9, '#3a3f4b', CONTOUR)
      c.r(2, 2, 10, 5, '#162231')
      for (let i = 0; i < 5; i++) {
        const [retrait, longueur, couleur] = lignes[(i + image * 2) % lignes.length]
        if (i % 2 === 0) c.r(3 + retrait, 2 + i, Math.min(longueur, 8 - retrait), 1, couleur)
        else c.r(3 + retrait, 2 + i, Math.min(longueur - 1, 8 - retrait), 1, couleur)
      }
      c.p(11, 2, '#5d7896')
      pied(c)
    })
  }
  const coque = (c: Crayon, allume: boolean): void => {
    c.boite(0, 0, 14, 9, '#3d424e', CONTOUR)
    c.r(4, 2, 6, 4, '#4a505d')
    c.r(4, 2, 6, 1, '#575e6c')
    if (allume) {
      c.r(1, 0, 12, 1, '#9fdcf7')
      c.p(11, 7, '#7ee07e')
    }
    c.r(6, 9, 2, 1, '#555b66')
    c.r(4, 10, 6, 1, '#3c414b')
  }
  ajouter(atlas, 'ecran:dos:eteint', 14, 11, (c) => coque(c, false))
  ajouter(atlas, 'ecran:dos:allume', 14, 11, (c) => coque(c, true))
}

function objetsDeBureau(c: Crayon, x: number, y: number, alea: () => number): void {
  const sorte = Math.floor(alea() * 6)
  if (sorte === 0) {
    // Tasse.
    c.boite(x + 2, y + 2, 5, 5, '#f4efe6', CONTOUR)
    c.r(x + 3, y + 3, 3, 1, '#7a4a2a')
    c.r(x + 7, y + 3, 1, 2, CONTOUR)
  } else if (sorte === 1) {
    // Pile de dossiers.
    c.boite(x, y + 1, 9, 6, '#f5f2ea', '#8b8178')
    c.r(x + 1, y + 2, 7, 1, '#d9c27a')
    c.r(x + 2, y + 4, 5, 1, '#b5aca2')
  } else if (sorte === 2) {
    c.modele(
      ['.kk.kk.', 'kGvkGGk', 'kgGGvGk', '.kGgGk.', '.kcccck', '.kcCcck', '..kkkk.'],
      { k: CONTOUR, g: '#3f7a3a', G: '#5f9e4a', v: '#83bf5c', c: '#c0693f', C: '#d68457' },
      x + 1,
      y
    )
  } else if (sorte === 3) {
    // Pot à crayons et post-it.
    c.boite(x + 1, y + 2, 4, 5, '#4f6d8a', CONTOUR)
    c.p(x + 2, y + 1, '#d0453c')
    c.p(x + 3, y, '#f2c14e')
    c.r(x + 6, y + 3, 4, 4, '#f7e27a')
  } else if (sorte === 4) {
    // Cahier ouvert.
    c.boite(x, y + 1, 10, 6, '#fbf8f0', '#8b8178')
    c.r(x + 5, y + 1, 1, 6, '#b5aca2')
    c.r(x + 1, y + 3, 3, 1, '#a7b4c2')
    c.r(x + 6, y + 3, 3, 1, '#a7b4c2')
  } else {
    // Gourde et téléphone.
    c.boite(x + 1, y, 3, 7, '#5fa8a0', CONTOUR)
    c.boite(x + 5, y + 3, 4, 4, '#2f3440', CONTOUR)
  }
}

function bureaux(atlas: Atlas): void {
  // Îlot de quatre bureaux : deux plateaux face à face, séparés par un panneau de feutre.
  for (let rang = 0; rang < 3; rang++) {
    const alea = hasard(400 + rang)
    ajouter(atlas, `bureau:ilot:${rang}`, 64, 32, (c) => {
      c.r(0, 0, 64, 27, CONTOUR)
      c.r(1, 1, 62, 25, '#ece5d8')
      c.r(1, 1, 62, 1, '#f8f4ec')
      c.r(31, 1, 2, 25, '#dcd3c4')
      // Panneau central.
      c.r(1, 11, 62, 1, '#b8cfc2')
      c.r(1, 12, 62, 2, '#8fae9f')
      c.r(1, 14, 62, 1, '#6f8c7f')
      // Chant avant et pieds.
      c.r(0, 26, 64, 4, CONTOUR)
      c.r(1, 26, 62, 3, '#c3b6a2')
      c.r(1, 26, 62, 1, '#d6cbb9')
      c.r(31, 26, 2, 3, '#ab9e8a')
      for (const x of [2, 29, 34, 60]) c.r(x, 29, 2, 3, '#4d4a50')
      // Claviers et souris des postes du bas, devant leur écran.
      for (const x of [2, 34]) {
        c.r(x + 1, 21, 11, 3, '#3c3f48')
        c.r(x + 2, 22, 9, 1, '#5b5f6a')
        c.r(x + 13, 22, 2, 2, '#d9dbe0')
      }
      // Objets personnels sur la moitié libre de chaque bureau.
      for (const x of [18, 50]) {
        objetsDeBureau(c, x + Math.floor(alea() * 3), 3, alea)
        objetsDeBureau(c, x + Math.floor(alea() * 3), 17, alea)
      }
    })
  }

  ajouter(atlas, 'bureau:patron', 80, 34, (c) => {
    c.r(0, 0, 80, 24, CONTOUR)
    c.r(1, 1, 78, 22, '#7a4a32')
    c.r(1, 1, 78, 1, '#94603f')
    for (let y = 4; y < 22; y += 5) c.r(3, y, 74, 1, '#6e422c')
    // Sous-main en cuir vert.
    c.boite(22, 8, 36, 12, '#3f5e4a', '#2b3f32')
    c.r(23, 9, 34, 1, '#4f7259')
    // Lampe de banquier.
    c.r(7, 4, 2, 9, '#c9a45c')
    c.modele(
      ['.kkkkkkkk.', 'kggGgggggk', 'kgggggggdk', '.kkkkkkkk.'],
      {
        k: CONTOUR,
        g: '#2f6b3f',
        G: '#5aa26a',
        d: '#21492b'
      },
      3,
      2
    )
    c.r(5, 12, 6, 2, '#a8843f')
    // Ordinateur portable, vu de dos.
    c.boite(60, 2, 14, 9, '#c4c9cf', CONTOUR)
    c.r(66, 5, 2, 2, '#e9ecef')
    c.r(59, 11, 16, 2, '#9aa1a9')
    // Papiers, tasse, téléphone.
    c.boite(30, 11, 9, 7, '#fbf8f0', '#8b8178')
    c.r(31, 13, 6, 1, '#b5aca2')
    c.r(31, 15, 4, 1, '#b5aca2')
    c.boite(44, 12, 5, 5, '#f4efe6', CONTOUR)
    c.r(45, 13, 3, 1, '#6b3e22')
    c.boite(64, 15, 9, 6, '#2f3440', CONTOUR)
    c.r(65, 16, 3, 4, '#454b58')
    // Façade avec filet doré et plaque.
    c.r(0, 23, 80, 11, CONTOUR)
    c.r(1, 23, 78, 1, '#c9a45c')
    c.r(1, 24, 78, 8, '#5c3826')
    c.r(4, 25, 30, 6, '#4f2f20')
    c.r(46, 25, 30, 6, '#4f2f20')
    c.boite(34, 25, 12, 5, '#d9b86a', '#7a5a2a')
    c.r(36, 27, 8, 1, '#7a5a2a')
    c.r(1, 32, 78, 2, '#3b2317')
  })
}

interface CouleursSiege {
  fond: string
  clair: string
  ombre: string
}

/** Chaise de bureau à roulettes, sous quatre angles. Le dossier « vu de dos » est un sprite à
 *  part, dessiné après le personnage assis. */
function chaises(atlas: Atlas, modele: string, couleurs: CouleursSiege, pieds: string): void {
  const { fond, clair, ombre } = couleurs
  const roues = (c: Crayon, y: number): void => {
    c.r(7, y, 2, 2, '#30323a')
    c.r(3, y + 2, 10, 1, '#30323a')
    c.p(3, y + 3, pieds)
    c.p(12, y + 3, pieds)
    c.p(7, y + 3, pieds)
  }
  ajouter(atlas, `${modele}:bas`, 16, 20, (c) => {
    // Vue de face : dossier au fond, assise devant.
    c.boite(3, 3, 10, 7, fond, CONTOUR)
    c.r(4, 4, 8, 1, clair)
    c.r(4, 8, 8, 1, ombre)
    c.boite(2, 9, 12, 5, fond, CONTOUR)
    c.r(3, 10, 10, 1, clair)
    roues(c, 14)
  })
  ajouter(atlas, `${modele}:haut`, 16, 20, (c) => {
    c.boite(2, 8, 12, 6, fond, CONTOUR)
    c.r(3, 9, 10, 1, clair)
    roues(c, 14)
  })
  ajouter(atlas, `${modele}:dossier`, 16, 20, (c) => {
    // Bas du dossier seulement : la personne assise reste visible des épaules à la tête.
    c.boite(3, 9, 10, 6, ombre, CONTOUR)
    c.r(4, 10, 8, 1, fond)
  })
  ajouter(atlas, `${modele}:droite`, 16, 20, (c) => {
    c.boite(2, 1, 4, 13, fond, CONTOUR)
    c.r(3, 2, 2, 1, clair)
    c.boite(2, 9, 11, 5, fond, CONTOUR)
    c.r(3, 10, 9, 1, clair)
    roues(c, 14)
  })
  ajouterMiroir(atlas, `${modele}:droite`, `${modele}:gauche`)
}

function salleDeReunion(atlas: Atlas): void {
  ajouter(atlas, 'table-reunion', 80, 50, (c) => {
    c.r(1, 2, 78, 40, CONTOUR)
    c.r(0, 3, 80, 38, CONTOUR)
    c.r(2, 3, 76, 38, '#c99a6b')
    c.r(1, 4, 78, 36, '#c99a6b')
    c.r(2, 3, 76, 1, '#ddb488')
    for (let y = 8; y < 40; y += 6) c.r(3, y, 74, 1, '#bd8d5f')
    // Façade.
    c.r(0, 41, 80, 6, CONTOUR)
    c.r(1, 41, 78, 4, '#8c6440')
    c.r(1, 41, 78, 1, '#a77a4f')
    c.r(4, 45, 3, 5, '#5b3f2a')
    c.r(73, 45, 3, 5, '#5b3f2a')
    // Ordinateurs et carnets devant chaque place.
    const portable = (x: number, y: number, versLeHaut: boolean): void => {
      c.boite(x, y, 12, 8, '#c4c9cf', CONTOUR)
      if (versLeHaut) c.r(x + 1, y + 1, 10, 4, '#3a4150')
      else c.r(x + 5, y + 3, 2, 2, '#e9ecef')
    }
    portable(2, 6, false)
    c.boite(34, 6, 10, 7, '#fbf8f0', '#8b8178')
    c.r(35, 8, 6, 1, '#a7b4c2')
    portable(66, 6, false)
    portable(2, 30, true)
    c.boite(34, 31, 10, 7, '#fbf8f0', '#8b8178')
    c.r(35, 33, 7, 1, '#a7b4c2')
    portable(66, 30, true)
    // Au centre : pieuvre de conférence, carafe et verres.
    c.modele(
      ['..kkkk..', '.kgggggk', 'kgggGgggk', '.kgggggk', '..kkkk..'].map((l) => l.slice(0, 9)),
      {
        k: CONTOUR,
        g: '#3a3d46',
        G: '#7ee07e'
      },
      36,
      20
    )
    c.boite(22, 17, 5, 9, '#bfe3f2', '#5d7f92')
    c.r(23, 21, 3, 4, '#8fcbe6')
    c.boite(55, 20, 4, 5, '#dff1f8', '#5d7f92')
    c.boite(16, 24, 4, 5, '#dff1f8', '#5d7f92')
  })
}

function coinDetente(atlas: Atlas): void {
  ajouter(atlas, 'fontaine', 16, 32, (c) => {
    c.modele(
      [
        '......kkkk......',
        '......kddk......',
        '....kkkkkkkk....',
        '...kbbBbbbbbk...',
        '...kbBbbbbbbk...',
        '...kbBbbbbbbk...',
        '...kbbbbbbbbk...',
        '...kwwwwwwwwk...',
        '...kbBbbbbbbk...',
        '...kbbbbbbbbk...',
        '....kbbbbbbk....',
        '.....kkkkkk.....'
      ],
      { k: CONTOUR, d: '#2f6f9c', b: '#7fc1e6', B: '#c4e6f6', w: '#a9d7ef' }
    )
    c.boite(2, 11, 12, 21, '#e6e9ec', CONTOUR)
    c.r(3, 12, 10, 1, '#f6f7f8')
    c.r(11, 13, 2, 18, '#cfd5da')
    c.r(4, 14, 8, 6, '#cfd5da')
    c.p(5, 15, '#d0453c')
    c.p(10, 15, '#3d6fb0')
    c.r(5, 18, 6, 1, '#9aa3ab')
    c.r(4, 23, 7, 1, '#cfd5da')
    c.r(4, 27, 7, 1, '#cfd5da')
    // Gobelets.
    c.r(14, 14, 2, 6, '#f6f7f8')
    c.r(14, 14, 2, 1, CONTOUR)
  })

  ajouter(atlas, 'cuisine', 80, 30, (c) => {
    // Plan de travail.
    c.r(0, 12, 80, 18, CONTOUR)
    c.r(1, 13, 78, 3, '#e3dcd0')
    c.r(1, 13, 78, 1, '#f1ece3')
    c.r(1, 16, 78, 1, '#b9b0a2')
    // Façades des placards.
    c.r(1, 17, 78, 11, '#8b6a50')
    for (let x = 1; x < 79; x += 13) {
      c.r(x, 17, 1, 11, '#6e523c')
      c.r(x + 1, 18, 11, 1, '#9d7b5f')
      c.r(x + 9, 21, 2, 1, '#e0d2b4')
    }
    c.r(1, 28, 78, 2, '#4e3a2b')
    // Machine à café.
    c.boite(16, 0, 14, 15, '#2f2f35', CONTOUR)
    c.r(17, 1, 12, 2, '#45454d')
    c.r(18, 4, 10, 5, '#1c1c21')
    c.p(26, 2, '#e0463c')
    c.p(24, 2, '#7ee07e')
    c.r(21, 9, 4, 1, '#8c8c96')
    c.boite(20, 10, 5, 4, '#f4efe6', CONTOUR)
    // Tasses en attente.
    c.boite(32, 9, 4, 4, '#e86a5c', CONTOUR)
    c.boite(37, 9, 4, 4, '#4fa3d1', CONTOUR)
    // Évier et robinet.
    c.r(46, 13, 14, 3, '#9aa3aa')
    c.r(47, 14, 12, 1, '#7d868e')
    c.r(52, 6, 2, 7, '#c9cfd4')
    c.r(52, 6, 5, 2, '#c9cfd4')
    c.p(56, 8, '#a8b0b6')
    // Micro-ondes et corbeille de fruits.
    c.boite(63, 3, 16, 11, '#d9dbde', CONTOUR)
    c.r(64, 5, 10, 7, '#3b4048')
    c.r(65, 6, 3, 1, '#59606b')
    c.r(75, 5, 3, 1, '#7d8590')
    c.r(75, 7, 3, 1, '#7d8590')
    c.r(4, 11, 10, 2, '#b98250')
    c.r(5, 9, 3, 3, '#f29e38')
    c.r(8, 9, 3, 3, '#d9473c')
    c.r(10, 10, 3, 2, '#8cc04a')
  })

  ajouter(atlas, 'frigo', 16, 32, (c) => {
    c.boite(1, 0, 14, 32, '#eef0f2', CONTOUR)
    c.r(2, 1, 12, 1, '#ffffff')
    c.r(12, 1, 2, 30, '#d5dadf')
    c.r(1, 10, 14, 1, '#9aa2aa')
    c.r(11, 4, 1, 4, '#8d959d')
    c.r(11, 13, 1, 8, '#8d959d')
    c.p(4, 14, '#e86a5c')
    c.p(6, 17, '#4fa3d1')
    c.r(4, 19, 3, 3, '#f7e27a')
    c.r(2, 30, 12, 1, '#b9c0c6')
  })

  ajouter(atlas, 'distributeur', 32, 32, (c) => {
    c.boite(0, 0, 32, 32, '#b8473f', CONTOUR)
    c.r(1, 1, 30, 2, '#d0645a')
    c.r(1, 29, 30, 2, '#8a3029')
    c.boite(3, 4, 18, 22, '#243040', CONTOUR)
    const friandises = ['#f2c14e', '#4fa3d1', '#e86a5c', '#7bc47f', '#f08ac0', '#f6f1e7']
    for (let rangee = 0; rangee < 4; rangee++) {
      const y = 6 + rangee * 5
      c.r(4, y + 3, 16, 1, '#5b6878')
      for (let i = 0; i < 5; i++) {
        c.r(5 + i * 3, y, 2, 3, friandises[(rangee * 2 + i) % friandises.length])
        c.p(5 + i * 3, y, eclaircir(friandises[(rangee * 2 + i) % friandises.length], 0.4))
      }
    }
    c.r(4, 5, 2, 18, 'rgba(255,255,255,0.18)')
    c.boite(23, 5, 6, 10, '#e2e4e8', CONTOUR)
    for (let y = 7; y < 14; y += 2) c.r(24, y, 4, 1, '#9aa1a9')
    c.r(24, 17, 4, 2, '#2b2530')
    c.r(24, 21, 4, 1, '#f2c14e')
    c.r(4, 27, 16, 2, '#1d2129')
  })

  ajouter(atlas, 'canape', 48, 22, (c) => {
    const f = '#3f7d84'
    const clair = '#5797a0'
    const ombre = '#2e5e64'
    c.r(2, 0, 44, 11, CONTOUR)
    c.r(3, 1, 42, 9, f)
    c.r(3, 1, 42, 2, clair)
    c.r(0, 5, 48, 14, CONTOUR)
    c.r(1, 6, 6, 12, f)
    c.r(41, 6, 6, 12, f)
    c.r(1, 6, 6, 1, clair)
    c.r(41, 6, 6, 1, clair)
    for (let i = 0; i < 3; i++) {
      const x = 7 + i * 11 + (i > 0 ? 1 : 0)
      c.r(x, 9, 11, 7, f)
      c.r(x, 9, 11, 1, clair)
      c.r(x, 15, 11, 1, ombre)
    }
    c.r(18, 9, 1, 7, ombre)
    c.r(30, 9, 1, 7, ombre)
    c.r(1, 16, 46, 2, ombre)
    c.r(2, 19, 3, 3, '#3a2a22')
    c.r(43, 19, 3, 3, '#3a2a22')
  })

  ajouter(atlas, 'fauteuil:droite', 16, 20, (c) => {
    const f = '#d39b3a'
    c.boite(1, 2, 6, 14, '#b07d27', CONTOUR)
    c.r(2, 3, 4, 1, '#e8b95a')
    c.boite(1, 8, 14, 8, f, CONTOUR)
    c.r(2, 9, 12, 1, '#e8b95a')
    c.boite(3, 6, 11, 4, f, CONTOUR)
    c.r(2, 16, 2, 3, '#3a2a22')
    c.r(12, 16, 2, 3, '#3a2a22')
  })
  ajouterMiroir(atlas, 'fauteuil:droite', 'fauteuil:gauche')

  ajouter(atlas, 'table-basse', 48, 16, (c) => {
    c.r(3, 2, 42, 9, CONTOUR)
    c.r(4, 3, 40, 7, '#a06c45')
    c.r(4, 3, 40, 1, '#b98252')
    c.r(4, 10, 40, 2, '#7a5034')
    c.r(5, 12, 2, 3, '#4e3424')
    c.r(41, 12, 2, 3, '#4e3424')
    c.boite(9, 4, 8, 5, '#e8e1d4', '#8b8178')
    c.r(10, 6, 5, 1, '#d0453c')
    c.boite(13, 5, 8, 4, '#9fd3e8', '#5d7f92')
    c.boite(30, 4, 5, 5, '#f4efe6', CONTOUR)
    c.r(31, 5, 3, 1, '#6b3e22')
  })

  ajouter(atlas, 'table-bistrot', 32, 16, (c) => {
    c.r(2, 1, 28, 10, CONTOUR)
    c.r(1, 2, 30, 8, CONTOUR)
    c.r(3, 2, 26, 8, '#eee8de')
    c.r(2, 3, 28, 6, '#eee8de')
    c.r(3, 2, 26, 1, '#ffffff')
    c.r(2, 9, 28, 2, '#c9c1b4')
    c.r(15, 11, 2, 4, '#3a3a40')
    c.r(11, 15, 10, 1, '#3a3a40')
    c.boite(14, 2, 4, 6, '#bfe3f2', '#5d7f92')
    c.p(15, 1, '#d0453c')
    c.p(16, 0, '#f2c14e')
  })

  ajouter(atlas, 'tapis:detente', 96, 80, (c) => {
    c.arrondi(0, 0, 96, 80, '#9c4f38')
    c.arrondi(1, 1, 94, 78, '#c86b4e')
    c.r(4, 4, 88, 72, '#e6b46a')
    c.r(6, 6, 84, 68, '#c86b4e')
    for (let y = 12; y < 70; y += 12) {
      for (let x = 12 + ((y / 12) % 2) * 6; x < 86; x += 12) {
        c.modele(
          ['..d..', '.dld.', 'dlolld'.slice(0, 5), '.dld.', '..d..'],
          {
            d: '#a95540',
            l: '#efd29a',
            o: '#e6b46a'
          },
          x - 2,
          y - 2
        )
      }
    }
    for (let x = 2; x < 94; x += 3) {
      c.p(x, 0, '#f0dcb4')
      c.p(x, 79, '#f0dcb4')
    }
  })

  ajouter(atlas, 'tapis:patron', 112, 96, (c) => {
    c.r(0, 0, 112, 96, '#2e3b5c')
    c.r(2, 2, 108, 92, '#c9a45c')
    c.r(4, 4, 104, 88, '#3e4f7a')
    c.r(10, 10, 92, 76, '#7a3b3b')
    c.r(12, 12, 88, 72, '#8a4646')
    for (let y = 20; y < 80; y += 16) {
      for (let x = 20 + ((y / 16) % 2) * 8; x < 96; x += 16) {
        c.modele(
          ['...g...', '..gbg..', '.gbcbg.', 'gbcccbg', '.gbcbg.', '..gbg..', '...g...'],
          {
            g: '#c9a45c',
            b: '#3e4f7a',
            c: '#e3d2a8'
          },
          x - 3,
          y - 3
        )
      }
    }
    for (let x = 6; x < 106; x += 4) {
      c.p(x, 6, '#c9a45c')
      c.p(x, 89, '#c9a45c')
    }
  })

  ajouter(atlas, 'tapis:open', 288, 80, (c) => {
    // Moquette en dalles sous les îlots : chaque dalle a son sens de fibre.
    for (let y = 0; y < 5; y++) {
      for (let x = 0; x < 18; x++) {
        const sens = (x + y) % 2 === 0
        c.r(x * 16, y * 16, 16, 16, sens ? '#8e9a8c' : '#8a9688')
        for (let k = 2; k < 16; k += 4) {
          if (sens) c.r(x * 16 + 1, y * 16 + k, 14, 1, '#939f91')
          else c.r(x * 16 + k, y * 16 + 1, 1, 14, '#939f91')
        }
      }
    }
    c.r(0, 0, 288, 1, '#6f7b6d')
    c.r(0, 79, 288, 1, '#6f7b6d')
    c.r(0, 0, 1, 80, '#6f7b6d')
    c.r(287, 0, 1, 80, '#6f7b6d')
  })

  ajouter(atlas, 'babyfoot', 48, 26, (c) => {
    c.r(2, 2, 44, 16, CONTOUR)
    c.r(3, 3, 42, 14, '#8a5a36')
    c.r(6, 5, 36, 10, '#4f9a4f')
    c.r(6, 5, 36, 1, '#64b264')
    c.r(23, 5, 1, 10, '#e9f3e9')
    c.r(6, 9, 2, 2, '#e9f3e9')
    c.r(40, 9, 2, 2, '#e9f3e9')
    // Barres et joueurs, rouges d'un côté, bleus de l'autre.
    for (const [i, x] of [10, 16, 28, 34].entries()) {
      c.r(x, 1, 1, 18, '#b9c0c6')
      const couleur = i % 2 === 0 ? '#d0453c' : '#3d6fb0'
      for (const y of [6, 10]) c.r(x - 1, y, 3, 2, couleur)
    }
    c.r(0, 1, 2, 18, '#30323a')
    c.r(46, 1, 2, 18, '#30323a')
    c.p(20, 8, '#ffffff')
    c.r(2, 17, 44, 3, '#6b4329')
    c.r(4, 20, 3, 6, '#4e3424')
    c.r(41, 20, 3, 6, '#4e3424')
  })

  ajouter(atlas, 'portemanteau', 14, 32, (c) => {
    c.r(6, 4, 2, 26, '#5e3b24')
    c.r(3, 29, 8, 2, '#4e3424')
    c.r(3, 3, 8, 2, '#5e3b24')
    // Une veste et une écharpe accrochées.
    c.modele(
      ['.kkkk.', 'kbbbbk', 'kbBbbk', 'kbbbbk', 'kbbbbk', 'kbbbbk', 'kbbbbk', '.kkkk.'],
      { k: CONTOUR, b: '#4f6d8a', B: '#6c8bab' },
      1,
      5
    )
    c.r(9, 5, 2, 10, '#c9584a')
    c.r(9, 14, 3, 2, '#c9584a')
  })

  ajouter(atlas, 'cartons', 16, 30, (c) => {
    const carton = (x: number, y: number, l: number, h: number): void => {
      c.boite(x, y, l, h, '#c9a16b', CONTOUR)
      c.r(x + 1, y + 1, l - 2, 1, '#ddb985')
      c.r(x + Math.floor(l / 2) - 1, y + 1, 2, h - 2, '#e6cf9f')
      c.r(x + 1, y + h - 2, l - 2, 1, '#a98150')
    }
    carton(0, 16, 16, 14)
    carton(2, 4, 13, 13)
    c.r(4, 9, 4, 2, '#3a3a40')
  })
  ajouter(atlas, 'cartons:petit', 16, 13, (c) => {
    c.boite(1, 1, 14, 12, '#c9a16b', CONTOUR)
    c.r(2, 2, 12, 1, '#ddb985')
    c.r(2, 5, 12, 1, '#e6cf9f')
    c.r(2, 11, 12, 1, '#a98150')
  })
  ajouter(atlas, 'lampadaire', 9, 32, (c) => {
    c.modele(['..kkkkk..', '.kyyyyyk.', 'kyYyyyyyk', 'kyyyyyyyk', '.kkkkkkk.'], {
      k: CONTOUR,
      y: '#f1e3c6',
      Y: '#fff8e6'
    })
    c.r(4, 5, 1, 24, '#3a3a40')
    c.r(2, 29, 5, 2, '#3a3a40')
  })
  ajouter(atlas, 'poubelle', 8, 10, (c) => {
    c.boite(0, 1, 8, 9, '#7d848c', CONTOUR)
    c.r(1, 2, 6, 1, '#9aa1a9')
    c.r(2, 0, 3, 2, '#f6f1e7')
  })
}

function bibliothequesEtRangements(atlas: Atlas): void {
  for (const [n, graine] of [
    [1, 11],
    [2, 23],
    [3, 37],
    [4, 41]
  ]) {
    ajouter(atlas, `bibliotheque:${n}`, 32, 34, (c) => etagere(c, 32, 34, graine))
  }
  ajouter(atlas, 'meuble-bas', 32, 24, (c) => {
    c.boite(0, 8, 32, 16, '#7a4a32', CONTOUR)
    c.r(1, 9, 30, 1, '#94603f')
    c.r(2, 11, 13, 11, '#6a3f2a')
    c.r(17, 11, 13, 11, '#6a3f2a')
    c.p(13, 16, '#c9a45c')
    c.p(18, 16, '#c9a45c')
    // Coupe, cadre photo et petite plante sur le dessus.
    c.modele(
      ['kyyyk', 'kyYyk', '.kyk.', '..k..', '.kkk.'],
      { k: CONTOUR, y: '#d9b24a', Y: '#f4dc8a' },
      4,
      3
    )
    c.boite(13, 2, 7, 7, '#9fd3e8', '#3b3140')
    c.r(14, 6, 5, 2, '#7fae6a')
    c.modele(
      ['.kk.kk', 'kGvkGk', '.kGGk.', '.kcck.', '.kcck.'],
      {
        k: CONTOUR,
        G: '#5f9e4a',
        v: '#83bf5c',
        c: '#c0693f'
      },
      23,
      3
    )
  })
  ajouter(atlas, 'imprimante', 32, 28, (c) => {
    c.boite(1, 4, 30, 24, '#dcdfe3', CONTOUR)
    c.r(2, 5, 28, 1, '#f1f3f5')
    c.r(2, 6, 28, 5, '#4a5059')
    c.r(4, 7, 8, 3, '#8fd18f')
    c.r(14, 8, 2, 1, '#e0463c')
    c.r(18, 8, 2, 1, '#9aa1a9')
    c.r(22, 8, 2, 1, '#9aa1a9')
    c.r(3, 14, 26, 1, '#b9bec4')
    c.r(3, 20, 26, 1, '#b9bec4')
    c.r(13, 16, 6, 1, '#8d959d')
    c.r(13, 22, 6, 1, '#8d959d')
    c.boite(6, 0, 14, 6, '#ffffff', '#8b8178')
    c.r(8, 2, 8, 1, '#b5aca2')
  })
}

function bulles(atlas: Atlas): void {
  ajouter(atlas, 'bulle:attente', 11, 15, (c) => {
    c.modele(
      [
        '..kkkkkkk..',
        '.kaaaaaaak.',
        'kaaaawaaaak',
        'kaaaawaaaak',
        'kaaaawaaaak',
        'kaaaawaaaak',
        'kaaaawaaaak',
        'kaaaaaaaaak',
        'kaaaawaaaak',
        '.kaaaaaaak.',
        '..kkkaakk..',
        '....kak....',
        '.....k.....'
      ],
      { k: CONTOUR, a: '#f2b33d', w: '#ffffff' }
    )
  })
  ajouter(atlas, 'bulle:parole', 13, 10, (c) => {
    c.modele(
      [
        '.kkkkkkkkkkk.',
        'kwwwwwwwwwwwk',
        'kwwwwwwwwwwwk',
        'kwwdwwdwwdwwk',
        'kwwwwwwwwwwwk',
        '.kkkwwkkkkkk.',
        '...kwk.......',
        '...kk........'
      ],
      { k: CONTOUR, w: '#ffffff', d: '#6b7066' }
    )
  })
  ajouter(atlas, 'ombre', 12, 4, (c) => {
    c.r(2, 0, 8, 4, 'rgba(40, 24, 40, 0.18)')
    c.r(0, 1, 12, 2, 'rgba(40, 24, 40, 0.18)')
  })
}

/** Remplit l'atlas avec tout le décor : sols, murs, meubles, bulles. */
export function genererDecor(atlas: Atlas): void {
  for (let v = 0; v < 4; v++) {
    solParquet(atlas, `sol:parquet:${v}`, v)
    solParquetPatron(atlas, `sol:parquet_patron:${v}`, v)
    solMoquette(atlas, `sol:moquette:${v}`, v)
    solCarrelage(atlas, `sol:carrelage:${v}`)
  }
  murs(atlas)
  decorMural(atlas)
  plantes(atlas)
  ecrans(atlas)
  bureaux(atlas)
  chaises(atlas, 'chaise', { fond: '#474c5c', clair: '#5d6376', ombre: '#363a47' }, '#1f2026')
  chaises(
    atlas,
    'chaise-reunion',
    { fond: '#3f7275', clair: '#58908f', ombre: '#2f5658' },
    '#1f2026'
  )
  chaises(atlas, 'visiteur', { fond: '#6b8f5e', clair: '#86a978', ombre: '#516f47' }, '#3a2a22')
  chaises(atlas, 'tabouret', { fond: '#a0683f', clair: '#bd8455', ombre: '#7c4f2f' }, '#3a2a22')
  ajouter(atlas, 'fauteuil-patron', 16, 22, (c) => {
    c.modele(
      [
        '..kkkkkkkkkkkk..',
        '.kbbBbbbbbbbbbk.',
        '.kbBbbbbbbbbbbk.',
        '.kbbbdbbdbbdbbk.',
        '.kbbbbbbbbbbbbk.',
        '.kbbdbbdbbdbbbk.',
        '.kbbbbbbbbbbbbk.',
        '.kbbbdbbdbbdbbk.',
        '.kbbbbbbbbbbbbk.',
        '.kbbbbbbbbbbbbk.',
        'kkkkkkkkkkkkkkkk',
        'kaabbbbbbbbbbaak',
        'kaaBbbbbbbbbbaak',
        'kaabbbbbbbbbbaak',
        'kkkkkkkkkkkkkkkk',
        '.......kk.......',
        '...kkkkkkkkkk...',
        '...k........k...'
      ],
      { k: CONTOUR, b: '#6e3d2b', B: '#8c5640', d: '#55301f', a: '#5a311f' },
      0,
      2
    )
  })
  salleDeReunion(atlas)
  coinDetente(atlas)
  bibliothequesEtRangements(atlas)
  bulles(atlas)
}
