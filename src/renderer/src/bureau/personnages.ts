// Les personnages du bureau : un physique stable par agent (coiffure, cheveux, teint, tenue),
// dessiné par le code dans l'atlas sous les noms `perso:<apparence>:<direction>:<pose>`.
import type { TeinteAgent } from '@shared/contrat'
import { COULEURS_TEINTE } from '@shared/teintes'
import type { Direction } from './plan'
import {
  CONTOUR,
  ajouter,
  ajouterMiroir,
  assombrir,
  eclaircir,
  melanger,
  type Atlas,
  type Crayon
} from './sprites'

export const LARGEUR_PERSONNAGE = 16
export const HAUTEUR_PERSONNAGE = 24

/** Poses dessinées pour chaque direction. `cligne` n'existe que de face. */
export const POSES = [
  'debout',
  'marche0',
  'marche1',
  'marche2',
  'marche3',
  'assis',
  'tape0',
  'tape1'
] as const
export type Pose = (typeof POSES)[number] | 'debout-cligne' | 'assis-cligne'

export function nomSprite(apparence: string, direction: Direction, pose: Pose): string {
  return `perso:${apparence}:${direction}:${pose}`
}

// ---------- Apparence ----------

/** Coiffures tirées au hasard pour les agents. Ajouter une entrée changerait le physique de
 *  toute l'équipe : le tirage dépend de la longueur de la liste. */
const COIFFURES = ['court', 'raie', 'long', 'carre', 'boucles', 'chignon', 'chauve'] as const
/** `degrade` (dégradé buzzcut) est réservée au patron. */
type Coiffure = (typeof COIFFURES)[number] | 'degrade'

const PEAUX = [
  { s: '#f6d5b8', t: '#e2b593' },
  { s: '#efc29c', t: '#d9a27b' },
  { s: '#dba57c', t: '#bf865f' },
  { s: '#b97b52', t: '#9c623f' },
  { s: '#8e5a3b', t: '#744830' },
  { s: '#6b4430', t: '#563424' }
]

const CHEVEUX = [
  '#2a2324',
  '#4a3226',
  '#6e4529',
  '#9a4a2a',
  '#d9b25e',
  '#a8a29e',
  '#c4682f',
  '#1f2a3a'
]

const PANTALONS = ['#3a4256', '#4a4a52', '#4d6a8f', '#8a7a5c', '#2e2c33', '#5a4a3e']

export interface Apparence {
  /** Clé stable, partie du nom des sprites. */
  cle: string
  coiffure: Coiffure
  peau: number
  cheveux: string
  vetement: string
  pantalon: string
  lunettes: boolean
  barbe: boolean
  cravate: boolean
}

/** Empreinte d'une chaîne (FNV-1a) : le même identifiant donne toujours le même physique. */
function empreinte(texte: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < texte.length; i++) {
    h ^= texte.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

function construire(
  graine: number,
  vetement: string,
  cravate: boolean,
  prefixe: string
): Apparence {
  const tirer = (n: number, sel: number): number => Math.floor(empreinte(`${graine}:${sel}`) % n)
  const coiffure = COIFFURES[tirer(COIFFURES.length, 1)]
  const peau = tirer(PEAUX.length, 2)
  let cheveux = CHEVEUX[tirer(CHEVEUX.length, 3)]
  if (coiffure === 'chauve' && cheveux === '#d9b25e') cheveux = '#a8a29e'
  const pantalon = PANTALONS[tirer(PANTALONS.length, 4)]
  const lunettes = tirer(4, 5) === 0
  const barbe = !['long', 'carre', 'chignon'].includes(coiffure) && tirer(4, 6) === 0
  return {
    cle: `${prefixe}${coiffure}-${peau}-${cheveux.slice(1)}-${vetement.slice(1)}-${pantalon.slice(1)}-${+lunettes}${+barbe}${+cravate}`,
    coiffure,
    peau,
    cheveux,
    vetement,
    pantalon,
    lunettes,
    barbe,
    cravate
  }
}

/** Physique d'un agent : coiffure, cheveux et teint d'après son identifiant, vêtement de sa
 *  teinte. Le chef d'équipe porte la cravate. */
export function apparenceAgent(id: string, teinte: TeinteAgent, estChef: boolean): Apparence {
  return construire(empreinte(id), COULEURS_TEINTE[teinte].point, estChef, 'a-')
}

/** Le patron, c'est l'utilisateur, dessiné à son image et non tiré au hasard : teint clair,
 *  cheveux bruns en dégradé buzzcut, costume sombre et cravate. */
export function apparencePatron(): Apparence {
  return {
    cle: 'patron',
    coiffure: 'degrade',
    peau: 0,
    cheveux: '#4a3226',
    vetement: '#3d4a5c',
    pantalon: '#3a4256',
    lunettes: false,
    barbe: false,
    cravate: true
  }
}

// ---------- Modèles ----------
// Grilles de 16 × 24. Lettres : k contour, s peau, t peau ombrée, e œil, m bouche, r joue,
// c vêtement, d vêtement ombré, l vêtement clair, p pantalon, q pantalon ombré, f chaussure,
// h cheveux, H reflet, g cheveux ombrés, D fondu des cheveux vers la peau, o monture de
// lunettes, T cravate.

const TETE_FACE = [
  '................',
  '................',
  '................',
  '....kkkkkkkk....',
  '...kssssssssk...',
  '...kssssssssk...',
  '...kssssssssk...',
  '...kssssssssk...',
  '...ksessssesk...',
  '...ksessssesk...',
  '...krssmmssrk...',
  '....kttttttk....'
]

const CORPS_FACE = [
  '...kcclsslcck...',
  '..kcccccccccck..',
  '..kcdccccccdck..',
  '..kcdccccccdck..',
  '..kcdccccccdck..',
  '..kskddddddksk..',
  '...kkppppppkk...'
]

const JAMBES_FACE = {
  neutre: [
    '....kppppppk....',
    '....kppkkppk....',
    '....kqpkkpqk....',
    '....kffkkffk....',
    '....kkk..kkk....'
  ],
  gauche: [
    '....kppppppk....',
    '....kppkkppk....',
    '....kffkkpqk....',
    '....kkkkkffk....',
    '.........kkk....'
  ],
  droite: [
    '....kppppppk....',
    '....kppkkppk....',
    '....kqpkkffk....',
    '....kffkkkkk....',
    '....kkk.........'
  ],
  assis: [
    '...kppppppppk...',
    '...kqppkkppqk...',
    '....kffkkffk....',
    '....kkk..kkk....',
    '................'
  ]
}

const TETE_DOS = [
  '................',
  '................',
  '................',
  '....kkkkkkkk....',
  '...kssssssssk...',
  '...kssssssssk...',
  '...kssssssssk...',
  '...kssssssssk...',
  '...kssssssssk...',
  '...kssssssssk...',
  '...kttssssttk...',
  '....kttttttk....'
]

const CORPS_DOS = [
  '...kcccccccck...',
  '..kcccccccccck..',
  '..kcdccccccdck..',
  '..kcdccccccdck..',
  '..kcdccccccdck..',
  '..kskddddddksk..',
  '...kkppppppkk...'
]

const TETE_PROFIL = [
  '................',
  '................',
  '................',
  '.....kkkkkk.....',
  '....kssssssk....',
  '...kssssssssk...',
  '...kssssssssk...',
  '...kssssssssk...',
  '...kssssssesk...',
  '...kssssssesk...',
  '...ktssssssmk...',
  '....kttssssk....'
]

const CORPS_PROFIL = [
  '....kccccccck...',
  '....kccccccck...',
  '....kcccddcck...',
  '....kcccddcck...',
  '....kcccddcck...',
  '....kcccsscck...',
  '....kkppppkk....'
]

const JAMBES_PROFIL = {
  neutre: [
    '.....kppppk.....',
    '.....kppppk.....',
    '.....kqppqk.....',
    '.....kfffffk....',
    '.....kkkkkkk....'
  ],
  pas: [
    '.....kppppk.....',
    '....kpppkppk....',
    '...kppk..kppk...',
    '..kffk....kffk..',
    '..kkk......kkk..'
  ],
  assis: [
    '....kpppppppk...',
    '....kkkkkkpqk...',
    '.........kpqk...',
    '.........kfffk..',
    '.........kkkkk..'
  ]
}

type Vue = 'face' | 'dos' | 'profil'

/** Coiffures : un calque par vue, posé sur la tête. Le point garde ce qui est dessous. */
const CHEVELURES: Record<Coiffure, Record<Vue, string[]>> = {
  court: {
    face: [
      '',
      '',
      '.....kkkkkk.....',
      '....khhHHhhk....',
      '...khhHhhhhhk...',
      '...khhhhhhhhk...',
      '...khghhhhghk...',
      '...kh......hk...'
    ],
    dos: [
      '',
      '',
      '.....kkkkkk.....',
      '....khhhhhhk....',
      '...khhHHhhhhk...',
      '...khhhhhhhhk...',
      '...khhhhhhhhk...',
      '...khhhhhhhhk...',
      '...khhhhhhhhk...',
      '...kghhhhhhgk...',
      '....kggggggk....'
    ],
    profil: [
      '',
      '',
      '.....kkkkk......',
      '....khhhhhk.....',
      '...khhHHhhhk....',
      '...khhhhhhhhk...',
      '...khhhhhhggk...',
      '...khhhhh.......',
      '...khhhh........',
      '...khhh.........',
      '...kkh..........'
    ]
  },
  raie: {
    face: [
      '',
      '',
      '.....kkkkkk.....',
      '....khhhhHHk....',
      '...khhhhhHHhk...',
      '...khhhhhhhhk...',
      '...kgghhhhhhk...',
      '...kh....gghk...'
    ],
    dos: [
      '',
      '',
      '.....kkkkkk.....',
      '....khhhhHHk....',
      '...khhhhhHHhk...',
      '...khhhhhhhhk...',
      '...khhhhhhhhk...',
      '...khhhhhhhhk...',
      '...khhhhhhhhk...',
      '...kghhhhhhgk...',
      '....kggggggk....'
    ],
    profil: [
      '',
      '',
      '.....kkkkk......',
      '....khhhhHk.....',
      '...khhhhHHhk....',
      '...khhhhhhhhk...',
      '...khhhhhhhhhk..',
      '...khhhhh..ggk..',
      '...khhhh........',
      '...khhh.........',
      '...kkh..........'
    ]
  },
  long: {
    face: [
      '',
      '',
      '.....kkkkkk.....',
      '....khhHHhhk....',
      '...khhHhhhhhk...',
      '..khhhhhhhhhhk..',
      '..khhhhhhhhhhk..',
      '..khh......hhk..',
      '..khk......khk..',
      '..khk......khk..',
      '..khk......khk..',
      '..khhk....khhk..',
      '..khhk....khhk..',
      '..kggk....kggk..',
      '...kk......kk...'
    ],
    dos: [
      '',
      '',
      '.....kkkkkk.....',
      '....khhhhhhk....',
      '...khhHHhhhhk...',
      '..khhhhhhhhhhk..',
      '..khhhhhhhhhhk..',
      '..khhhhhhhhhhk..',
      '..khhhhhhhhhhk..',
      '..khhhhhhhhhhk..',
      '..khhhhhhhhhhk..',
      '..khhhhhhhhhhk..',
      '..khhhhhhhhhhk..',
      '..khhhhhhhhhhk..',
      '...kggggggggggk.'.slice(0, 16),
      '....kkkkkkkkk...'
    ],
    profil: [
      '',
      '',
      '.....kkkkk......',
      '....khhhhhk.....',
      '...khhHHhhhk....',
      '..khhhhhhhhhk...',
      '..khhhhhhhhggk..',
      '..khhhhhh...k...',
      '..khhhhh........',
      '..khhhhh........',
      '..khhhhh........',
      '..khhhhk........',
      '..khhhhk........',
      '..kgggk.........',
      '...kkk..........'
    ]
  },
  carre: {
    face: [
      '',
      '',
      '.....kkkkkk.....',
      '....khhHHhhk....',
      '...khHhhhhhhk...',
      '..khhhhhhhhhhk..',
      '..khhhhhhhhhhk..',
      '..khh......hhk..',
      '..khk......khk..',
      '..khk......khk..',
      '..kgk......kgk..',
      '...kk......kk...'
    ],
    dos: [
      '',
      '',
      '.....kkkkkk.....',
      '....khhhhhhk....',
      '...khhHHhhhhk...',
      '..khhhhhhhhhhk..',
      '..khhhhhhhhhhk..',
      '..khhhhhhhhhhk..',
      '..khhhhhhhhhhk..',
      '..khhhhhhhhhhk..',
      '..kggggggggggk..',
      '...kkkkkkkkkk...'
    ],
    profil: [
      '',
      '',
      '.....kkkkk......',
      '....khhhhhk.....',
      '...khhHHhhhk....',
      '..khhhhhhhhhk...',
      '..khhhhhhhhggk..',
      '..khhhhhh...k...',
      '..khhhhh........',
      '..khhhhh........',
      '..kggggk........',
      '...kkkk.........'
    ]
  },
  boucles: {
    face: [
      '.....kkkkkk.....',
      '...kkhhHhhhkk...',
      '..khhHHhhghhhk..',
      '.khhgHhhhghHhhk.',
      '.khHhhghHhhhghk.',
      '.khhhhhhhhhhhhk.',
      '.khghhhhhhhhghk.',
      '.khh........hhk.',
      '.kgk........kgk.',
      '..kk........kk..'
    ],
    dos: [
      '.....kkkkkk.....',
      '...kkhhhhhhkk...',
      '..khhhHhhghhhk..',
      '.khhghhhHhhhhhk.',
      '.khhhhghhhhghhk.',
      '.khHhhhhhgHhhhk.',
      '.khhhhghhhhghhk.',
      '.khHhhhhhgHhhhk.',
      '.khhhhghhhhghhk.',
      '..khhghhhhghhk..',
      '...kkkkkkkkkk...'
    ],
    profil: [
      '....kkkkkk......',
      '..kkhhhhhhkk....',
      '.khhhHhhhghhk...',
      '.khhghhhHhhhhk..',
      '.khhhhghhhhhhk..',
      '.khHhhhhhghhhhk.',
      '.khhhhghhhhgghk.',
      '.khhhhhhh.......',
      '.kghhhhh........',
      '..kghhk.........',
      '...kkk..........'
    ]
  },
  chignon: {
    face: [
      '......kkkk......',
      '.....khhHhk.....',
      '....kkhhhhkk....',
      '....khhHHhhk....',
      '...khhhhhhhhk...',
      '...khhhhhhhhk...',
      '...khhh..hhhk...',
      '...kh......hk...'
    ],
    dos: [
      '......kkkk......',
      '.....khhhhk.....',
      '....kkhhhhkk....',
      '....khhhhhhk....',
      '...khhHHhhhhk...',
      '...khhhhhhhhk...',
      '...khhhhhhhhk...',
      '...khhhhhhhhk...',
      '...khhhhhhhhk...',
      '...kghhhhhhgk...',
      '....kggggggk....'
    ],
    profil: [
      '................',
      '..kkk...........',
      '.khhhkkkkk......',
      '.khhkhhhhhk.....',
      '..kkhhHHhhhk....',
      '...khhhhhhhhk...',
      '...khhhhhhggk...',
      '...khhhhh.......',
      '...khhh.........',
      '...kkh..........'
    ]
  },
  chauve: {
    face: ['', '', '', '', '....HH..........', '', '...kg......gk...', '...kg......gk...'],
    dos: [
      '',
      '',
      '',
      '',
      '....HH..........',
      '',
      '',
      '...kggggggggk...',
      '...kggggggggk...',
      '...kggggggggk...'
    ],
    profil: [
      '',
      '',
      '',
      '',
      '.....HH.........',
      '',
      '...kgg..........',
      '...kggg.........',
      '...kggg.........'
    ]
  },
  // Dégradé buzzcut : une calotte rase qui épouse le crâne, sans volume, puis les tempes et
  // la nuque qui passent au ton de la peau.
  degrade: {
    face: [
      '',
      '',
      '',
      '....kkkkkkkk....',
      '...khhhHHhhhk...',
      '...kDhhhhhhDk...',
      '...kD......Dk...'
    ],
    dos: [
      '',
      '',
      '',
      '....kkkkkkkk....',
      '...khhhHHhhhk...',
      '...khhhhhhhhk...',
      '...khhhhhhhhk...',
      '...kDhhhhhhDk...',
      '...kDDDDDDDDk...',
      '...kDD....DDk...'
    ],
    profil: [
      '',
      '',
      '',
      '.....kkkkkk.....',
      '....khhHHhhk....',
      '...khhhhhhhhk...',
      '...khhhhhhD.....',
      '...kDDDD........',
      '...kDDD.........',
      '...kDD..........'
    ]
  }
}

const BARBE: Record<Vue, string[]> = {
  face: ['', '', '', '', '', '', '', '', '', '', '...kh.hhhh.hk...', '....khhhhhhk....'],
  dos: [],
  profil: ['', '', '', '', '', '', '', '', '', '', '...k.....hhhk...', '....k.hhhhk.....']
}

const LUNETTES: Record<Vue, string[]> = {
  face: ['', '', '', '', '', '', '', '', '....o.oooo.o....', '....o.o..o.o....'],
  dos: [],
  profil: ['', '', '', '', '', '', '', '', '......oooo.o....', '..........o.o...']
}

type Grille = string[][]

function grilleVide(): Grille {
  return Array.from({ length: HAUTEUR_PERSONNAGE }, () =>
    Array.from({ length: LARGEUR_PERSONNAGE }, () => '.')
  )
}

function poser(grille: Grille, calque: readonly string[], debut = 0): void {
  calque.forEach((ligne, i) => {
    const y = debut + i
    if (y >= HAUTEUR_PERSONNAGE) return
    for (let x = 0; x < Math.min(ligne.length, LARGEUR_PERSONNAGE); x++) {
      if (ligne[x] !== '.') grille[y][x] = ligne[x]
    }
  })
}

/** Remplace une case, sans rien faire hors de la grille. */
function fixer(grille: Grille, x: number, y: number, lettre: string): void {
  if (y >= 0 && y < HAUTEUR_PERSONNAGE && x >= 0 && x < LARGEUR_PERSONNAGE) grille[y][x] = lettre
}

type PoseBase =
  'debout' | 'marche0' | 'marche1' | 'marche2' | 'marche3' | 'assis' | 'tape0' | 'tape1'

function composer(a: Apparence, vue: Vue, pose: PoseBase, cligne: boolean): Grille {
  const g = grilleVide()
  const tete = vue === 'face' ? TETE_FACE : vue === 'dos' ? TETE_DOS : TETE_PROFIL
  const corps = vue === 'face' ? CORPS_FACE : vue === 'dos' ? CORPS_DOS : CORPS_PROFIL
  poser(g, tete)
  poser(g, corps, 12)
  const assis = pose === 'assis' || pose === 'tape0' || pose === 'tape1'
  if (vue === 'profil') {
    const pas = pose === 'marche0' || pose === 'marche2'
    poser(g, assis ? JAMBES_PROFIL.assis : pas ? JAMBES_PROFIL.pas : JAMBES_PROFIL.neutre, 19)
    // Le bras balance d'avant en arrière avec le pas.
    if (pose === 'marche0') {
      fixer(g, 7, 17, 'c')
      fixer(g, 8, 17, 'c')
      fixer(g, 9, 17, 's')
      fixer(g, 10, 17, 'k')
    } else if (pose === 'marche2') {
      fixer(g, 7, 17, 'c')
      fixer(g, 8, 17, 'c')
      fixer(g, 6, 17, 's')
    }
    if (assis) {
      // Bras posé vers l'avant, sur les cuisses ou le clavier.
      fixer(g, 9, 16, 'd')
      fixer(g, 10, 16, pose === 'tape1' ? 'k' : 's')
      fixer(g, 9, 17, 's')
    }
  } else {
    const jambes =
      pose === 'marche0'
        ? JAMBES_FACE.gauche
        : pose === 'marche2'
          ? JAMBES_FACE.droite
          : assis
            ? JAMBES_FACE.assis
            : JAMBES_FACE.neutre
    poser(g, jambes, 19)
    // Les mains montent et descendent en marchant.
    if (pose === 'marche0') {
      fixer(g, 3, 16, 's')
      fixer(g, 3, 17, 'k')
    } else if (pose === 'marche2') {
      fixer(g, 12, 16, 's')
      fixer(g, 12, 17, 'k')
    }
    if (pose === 'tape0' || pose === 'tape1') {
      // Avant-bras tendus vers le clavier : les mains quittent les flancs, un coude bouge.
      fixer(g, 3, 17, 'k')
      fixer(g, 12, 17, 'k')
      if (vue === 'face') {
        fixer(g, pose === 'tape0' ? 5 : 6, 16, 's')
        fixer(g, pose === 'tape0' ? 9 : 10, 17, 's')
      }
      const coude = pose === 'tape0' ? 2 : 13
      fixer(g, coude, 15, 'c')
      fixer(g, pose === 'tape0' ? 1 : 14, 15, 'k')
      fixer(g, coude, 16, 'k')
    }
    if (a.cravate && vue === 'face') {
      for (const y of [13, 14, 15, 16]) fixer(g, 7, y, 'T')
      for (const y of [13, 14, 15]) fixer(g, 8, y, 'T')
      fixer(g, 6, 12, 'l')
      fixer(g, 9, 12, 'l')
    }
  }
  poser(g, CHEVELURES[a.coiffure][vue])
  if (a.barbe) poser(g, BARBE[vue])
  if (a.lunettes) poser(g, LUNETTES[vue])
  if (cligne && vue === 'face') {
    fixer(g, 5, 8, 's')
    fixer(g, 10, 8, 's')
  }
  return g
}

function peindre(c: Crayon, g: Grille, a: Apparence): void {
  const peau = PEAUX[a.peau]
  const palette: Record<string, string> = {
    k: CONTOUR,
    s: peau.s,
    t: peau.t,
    e: '#2a2030',
    m: assombrir(peau.t, 0.15),
    r: melanger(peau.s, '#e8857a', 0.3),
    c: a.vetement,
    d: assombrir(a.vetement, 0.22),
    l: a.cravate ? '#f4f1ea' : eclaircir(a.vetement, 0.3),
    p: a.pantalon,
    q: assombrir(a.pantalon, 0.25),
    f: '#30241f',
    h: a.cheveux,
    H: eclaircir(a.cheveux, 0.28),
    g: assombrir(a.cheveux, 0.25),
    D: melanger(peau.s, a.cheveux, 0.45),
    o: '#3a3440',
    T: '#9c2f36'
  }
  g.forEach((ligne, y) =>
    ligne.forEach((lettre, x) => {
      const couleur = palette[lettre]
      if (couleur) c.p(x, y, couleur)
    })
  )
}

const POSES_BASE: readonly PoseBase[] = POSES

/** Ajoute à l'atlas tous les sprites d'une apparence, s'ils n'y sont pas déjà. */
export function assurerApparence(atlas: Atlas, a: Apparence): void {
  if (atlas.has(nomSprite(a.cle, 'bas', 'debout'))) return
  const vues: [Direction, Vue][] = [
    ['bas', 'face'],
    ['haut', 'dos'],
    ['droite', 'profil']
  ]
  for (const [direction, vue] of vues) {
    for (const pose of POSES_BASE) {
      ajouter(
        atlas,
        nomSprite(a.cle, direction, pose),
        LARGEUR_PERSONNAGE,
        HAUTEUR_PERSONNAGE,
        (c) => peindre(c, composer(a, vue, pose, false), a)
      )
    }
  }
  for (const pose of ['debout', 'assis'] as const) {
    ajouter(
      atlas,
      nomSprite(a.cle, 'bas', `${pose}-cligne`),
      LARGEUR_PERSONNAGE,
      HAUTEUR_PERSONNAGE,
      (c) => peindre(c, composer(a, 'face', pose, true), a)
    )
  }
  for (const pose of POSES_BASE) {
    ajouterMiroir(atlas, nomSprite(a.cle, 'droite', pose), nomSprite(a.cle, 'gauche', pose))
  }
}
