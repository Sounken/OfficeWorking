// Les personnages du bureau : un physique stable par agent (coiffure, cheveux, teint, tenue),
// dessiné par le code dans l'atlas sous les noms `perso:<apparence>:<direction>:<pose>`.
import type { TeinteAgent } from '@shared/contrat'
import { COULEURS_TEINTE } from '@shared/teintes'
import { figureDe, type Figure } from './figures'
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

/** Poses dessinées pour chaque direction. `cligne` n'existe que de face. `etire` : assis, qui
 *  s'étire les bras levés ; `baille` : de même, les yeux fermés et la bouche grande ouverte ;
 *  `tasse` et `debout-tasse` : une tasse portée au visage. */
export const POSES = [
  'debout',
  'marche0',
  'marche1',
  'marche2',
  'marche3',
  'assis',
  'tape0',
  'tape1',
  'etire',
  'baille',
  'tasse',
  'debout-tasse'
] as const
export type Pose = (typeof POSES)[number] | 'debout-cligne' | 'assis-cligne'

export function nomSprite(apparence: string, direction: Direction, pose: Pose): string {
  return `perso:${apparence}:${direction}:${pose}`
}

// ---------- Apparence ----------

/** Coiffures tirées au hasard pour les agents. Ajouter une entrée changerait le physique de
 *  toute l'équipe : le tirage dépend de la longueur de la liste. */
const COIFFURES = ['court', 'raie', 'long', 'carre', 'boucles', 'chignon', 'chauve'] as const
/** Hors tirage : `degrade` (dégradé buzzcut) est réservée au patron, les trois autres aux
 *  figures de la série. */
type Coiffure = (typeof COIFFURES)[number] | 'degrade' | 'raie-milieu' | 'bataille' | 'ondule'

/** `grande` allonge le buste d'un pixel, `forte` élargit le buste et arrondit le ventre. */
type Silhouette = 'normale' | 'grande' | 'forte'

const CRAVATE_ROUGE = '#9c2f36'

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
  /** Couleur de la cravate ; null sans cravate. */
  cravate: string | null
  /** Chemise vue sous une veste ou un gilet ouvert ; null quand le vêtement est la chemise. */
  chemise: string | null
  silhouette: Silhouette
  /** Le bas est une jupe, du ton du pantalon : jambes nues sous le genou. */
  robe: boolean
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
    cravate: cravate ? CRAVATE_ROUGE : null,
    chemise: null,
    silhouette: 'normale',
    robe: false
  }
}

/** Les figures de la série, dessinées d'après leurs traits les plus reconnaissables. */
const APPARENCES_FIGURES: Record<Figure, Apparence> = {
  // Raie au milieu, lunettes, chemise jaune moutarde et cravate sombre.
  dwight: {
    cle: 'figure-dwight',
    coiffure: 'raie-milieu',
    peau: 0,
    cheveux: '#6e4529',
    vetement: '#c9a43a',
    pantalon: '#5a4a3e',
    lunettes: true,
    barbe: false,
    cravate: '#3a3440',
    chemise: null,
    silhouette: 'normale',
    robe: false
  },
  // Grand et mince, cheveux en bataille, chemise bleu clair et cravate.
  jim: {
    cle: 'figure-jim',
    coiffure: 'bataille',
    peau: 0,
    cheveux: '#4a3226',
    vetement: '#a9c8e8',
    pantalon: '#4a4a52',
    lunettes: false,
    barbe: false,
    cravate: '#7a3340',
    chemise: null,
    silhouette: 'grande',
    robe: false
  },
  // Cheveux châtain roux mi-longs et ondulés, gilet rose sur un chemisier clair.
  pam: {
    cle: 'figure-pam',
    coiffure: 'ondule',
    peau: 0,
    cheveux: '#9a4a2a',
    vetement: '#e39ab0',
    pantalon: '#4d5470',
    lunettes: false,
    barbe: false,
    cravate: null,
    chemise: '#f4efe6',
    silhouette: 'normale',
    robe: false
  },
  // Longs cheveux noirs, peau brune, robe rose vif.
  kelly: {
    cle: 'figure-kelly',
    coiffure: 'long',
    peau: 3,
    cheveux: '#1e1a1c',
    vetement: '#e2407f',
    pantalon: '#e2407f',
    lunettes: false,
    barbe: false,
    cravate: null,
    chemise: null,
    silhouette: 'normale',
    robe: true
  },
  // Corpulent, crâne dégarni, costume sombre sur une chemise verte.
  kevin: {
    cle: 'figure-kevin',
    coiffure: 'chauve',
    peau: 1,
    cheveux: '#7a5a40',
    vetement: '#3a3d48',
    pantalon: '#3a3d48',
    lunettes: false,
    barbe: false,
    cravate: null,
    chemise: '#6fa35a',
    silhouette: 'forte',
    robe: false
  },
  // Jeune, cheveux noirs courts, gilet bleu nuit sur une chemise claire, cravate fine.
  ryan: {
    cle: 'figure-ryan',
    coiffure: 'court',
    peau: 1,
    cheveux: '#2a2324',
    vetement: '#34405e',
    pantalon: '#2e2c33',
    lunettes: false,
    barbe: false,
    cravate: '#8a8f9c',
    chemise: '#eef1f6',
    silhouette: 'normale',
    robe: false
  },
  // Dessiné pour l'application, pas d'après la série : barbe courte, cheveux bruns à la raie,
  // gilet caramel ouvert sur une chemise bleu ciel. Le caramel tire vers l'orange pour ne pas
  // se confondre avec la chemise moutarde de Dwight.
  oscar: {
    cle: 'figure-oscar',
    coiffure: 'raie',
    peau: 2,
    // Un brun chaud plutôt que noir : plus sombre, la barbe ferait un masque sur le visage.
    cheveux: '#4f3527',
    vetement: '#b9772f',
    pantalon: '#3f434d',
    lunettes: false,
    barbe: true,
    cravate: null,
    chemise: '#cfe0ef',
    silhouette: 'normale',
    robe: false
  },
  // Coiffé avec soin, cheveux châtain clair à la raie, pull bordeaux à col en V sur une
  // chemise rose pâle, cravate rayée sombre : le style étudiant sage.
  andy: {
    cle: 'figure-andy',
    coiffure: 'raie',
    peau: 0,
    cheveux: '#8a6a45',
    vetement: '#8e2f45',
    pantalon: '#c9b892',
    lunettes: false,
    barbe: false,
    cravate: '#2f3a55',
    chemise: '#f2d4d8',
    silhouette: 'normale',
    robe: false
  },
  // Dessiné pour l'application, style décontracté : peau foncée, crâne rasé, barbe courte,
  // sweat à capuche bleu canard sur un tee-shirt clair, jean. Ni cravate ni chemise.
  darryl: {
    cle: 'figure-darryl',
    coiffure: 'chauve',
    peau: 4,
    cheveux: '#241c1c',
    vetement: '#2f7a7e',
    pantalon: '#4d6a8f',
    lunettes: false,
    barbe: true,
    cravate: null,
    chemise: '#e9e4da',
    silhouette: 'grande',
    robe: false
  }
}

/** Physique d'un agent. Un prénom de la série donne l'apparence fixe de sa figure, quelles que
 *  soient sa teinte et sa place dans l'équipe. Sinon : coiffure, cheveux et teint d'après son
 *  identifiant, vêtement de sa teinte, et la cravate pour le chef d'équipe. */
export function apparenceAgent(
  id: string,
  prenom: string,
  teinte: TeinteAgent,
  estChef: boolean
): Apparence {
  const figure = figureDe(prenom)
  if (figure) return APPARENCES_FIGURES[figure]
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
    cravate: CRAVATE_ROUGE,
    chemise: null,
    silhouette: 'normale',
    robe: false
  }
}

// ---------- Modèles ----------
// Grilles de 16 × 24. Lettres : k contour, s peau, t peau ombrée, e œil, m bouche, r joue,
// c vêtement, d vêtement ombré, l vêtement clair, p pantalon, q pantalon ombré, f chaussure,
// h cheveux, H reflet, g cheveux ombrés, D fondu des cheveux vers la peau, o monture de
// lunettes, T cravate, v chemise sous la veste, w tasse, b café, V vapeur.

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

/** Silhouette forte : buste élargi d'un pixel de chaque côté, ventre en avant de profil. */
const CORPS_FORT: Record<Vue, string[]> = {
  face: [
    '..kccclsslccck..',
    '.kcccccccccccck.',
    '.kcdccccccccdck.',
    '.kcdccccccccdck.',
    '.kcdccccccccdck.',
    '.kskddddddddksk.',
    '..kkppppppppkk..'
  ],
  dos: [
    '..kcccccccccck..',
    '.kcccccccccccck.',
    '.kcdccccccccdck.',
    '.kcdccccccccdck.',
    '.kcdccccccccdck.',
    '.kskddddddddksk.',
    '..kkppppppppkk..'
  ],
  profil: [
    '....kccccccck...',
    '....kcccccccck..',
    '....kcccddcccck.',
    '....kcccddcccck.',
    '....kcccddccck..',
    '....kcccssccck..',
    '....kkpppppk....'
  ]
}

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
      '...khhhhhhhhk...',
      '...kDhhhhhhDk...',
      '...kD......Dk...'
    ],
    dos: [
      '',
      '',
      '',
      '....kkkkkkkk....',
      '...khhhhhhhhk...',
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
      '....khhhhhhk....',
      '...khhhhhhhhk...',
      '...khhhhhhD.....',
      '...kDDDD........',
      '...kDDD.........',
      '...kDD..........'
    ]
  },
  // Raie au milieu, cheveux plaqués qui tombent en rideau de part et d'autre du front.
  'raie-milieu': {
    face: [
      '',
      '',
      '.....kkkkkk.....',
      '....khHggHhk....',
      '...khHhgghHhk...',
      '...khhh..hhhk...',
      '...khh....hhk...',
      '...kg......gk...'
    ],
    dos: [
      '',
      '',
      '.....kkkkkk.....',
      '....khhgghhk....',
      '...khHhgghHhk...',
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
      '...khhhhhhggk...',
      '...khhhhh.......',
      '...khhhh........',
      '...khhh.........',
      '...kkh..........'
    ]
  },
  // En bataille : des mèches dressées au-dessus du crâne et d'autres sur le front.
  bataille: {
    face: [
      '',
      '......kk.k......',
      '....kkhhkhkk....',
      '...khhHhhHhhk...',
      '...khHhhhhHhk...',
      '...khhhhhhhhk...',
      '...khgh.hghhk...',
      '...kh.g..g.hk...'
    ],
    dos: [
      '',
      '......kk.k......',
      '....kkhhkhkk....',
      '...khhHhhHhhk...',
      '...khhhhhhhhk...',
      '...khhhhhhhhk...',
      '...khhhhhhhhk...',
      '...khhhhhhhhk...',
      '...khhhhhhhhk...',
      '...kghhhhhhgk...',
      '....kggggggk....'
    ],
    profil: [
      '',
      '.....kk.k.......',
      '....kkhhkhk.....',
      '...khhHhhhhk....',
      '...khhhhhhhhk...',
      '...khhhhhhhgk...',
      '...khhhhhh.g....',
      '...khhhhh.......',
      '...khhhh........',
      '...khhh.........',
      '...kkh..........'
    ]
  },
  // Mi-longs et ondulés : une frange de côté, des vagues qui s'évasent et tombent sur les
  // épaules.
  ondule: {
    face: [
      '',
      '',
      '.....kkkkkk.....',
      '....khhHHhhk....',
      '...khHhhhhhhk...',
      '..khhhhhhhhhhk..',
      '..khhhhhh...hk..',
      '..khhg......hk..',
      '..khk......khk..',
      '..khk......khk..',
      '.khhk......khhk.',
      '.khgk......kghk.',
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
      '.khhhhhhhhhhhhk.',
      '.khhhhhhhhhhhhk.',
      '..khhghhhhghhk..',
      '..kghhghhghhgk..',
      '...kkk.kk.kkk...'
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
      '.khhhhhh........',
      '.khhhhhk........',
      '..khhhk.........',
      '..kgghk.........',
      '...kkk..........'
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

/** Première ligne des jambes sous la jupe d'une robe, debout comme assis. */
const LIGNE_GENOU = 20
/** Ligne du buste doublée pour une grande silhouette, une fois la tête remontée d'un pixel. */
const LIGNE_BUSTE_ALLONGE = 13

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

type PoseBase = (typeof POSES)[number]

/** Bras d'un côté, levé, la main derrière la tête : le coude pointe à hauteur du haut du
 *  crâne, puis le bras redescend à l'épaule. `x` : colonne du bras le long de la tête ;
 *  `dehors` : -1 à gauche, 1 à droite. */
function brasLeve(g: Grille, x: number, dehors: -1 | 1): void {
  const coude = x + dehors
  fixer(g, x, 3, 'k')
  fixer(g, coude, 3, 'k')
  for (const y of [4, 5, 6]) {
    fixer(g, x, y, 'c')
    fixer(g, coude, y, 'c')
    fixer(g, coude + dehors, y, 'k')
  }
  fixer(g, coude, 7, 'k')
  for (const y of [7, 8, 9, 10, 11]) fixer(g, x, y, y < 9 ? 'c' : 'd')
  for (const y of [8, 9, 10, 11]) fixer(g, coude, y, 'k')
}

/** Qui s'étire lève les bras, les mains jointes derrière la tête : les deux coudes se dressent
 *  de chaque côté ; de profil, un seul, derrière la nuque. Posé après les cheveux, qui ne
 *  doivent pas le cacher. */
function brasEtires(g: Grille, vue: Vue, ecart: number): void {
  if (vue === 'profil') {
    brasLeve(g, 2, -1)
    fixer(g, 3, 12, 'd')
    return
  }
  for (const [x, dehors] of [
    [2 - ecart, -1],
    [13 + ecart, 1]
  ] as const) {
    // Le bras ne pend plus le long du buste : ses pixels redeviennent le flanc du buste.
    for (let y = 13; y <= 17; y++) {
      fixer(g, x, y, '.')
      fixer(g, x - dehors, y, 'k')
    }
    fixer(g, x, 12, 'k')
    brasLeve(g, x, dehors)
  }
}

/** Le bâillement : yeux fermés et bouche grande ouverte. De dos, rien de plus que les bras
 *  levés. Posé après les cheveux et les lunettes. */
function boucheOuverte(g: Grille, vue: Vue): void {
  if (vue === 'dos') return
  if (vue === 'face') {
    for (const x of [5, 10]) fixer(g, x, 8, 's')
    for (const x of [7, 8]) for (const y of [10, 11]) fixer(g, x, y, 'e')
    return
  }
  fixer(g, 11, 8, 's')
  fixer(g, 11, 10, 'e')
  fixer(g, 11, 11, 'e')
}

/** Une tasse portée à la bouche par la main droite, un filet de vapeur au-dessus ; elle
 *  dépasse du visage pour ne pas se confondre avec des lunettes. De dos, seul le coude levé
 *  se voit. Posée après les cheveux. */
function tasseALaBouche(g: Grille, vue: Vue, ecart: number): void {
  if (vue === 'dos') {
    fixer(g, 12 + ecart, 17, 'd')
    fixer(g, 13 + ecart, 13, 'c')
    fixer(g, 14 + ecart, 13, 'k')
    fixer(g, 14 + ecart, 14, 'k')
    return
  }
  // Coin haut gauche de la tasse, contour compris : au coin de la bouche, de face comme de
  // profil.
  const x0 = vue === 'face' ? 10 : 12
  const y0 = 9
  for (let y = y0; y <= y0 + 4; y++) {
    for (let x = x0; x <= x0 + 3; x++) {
      const bord = x === x0 || x === x0 + 3 || y === y0 || y === y0 + 4
      fixer(g, x, y, bord ? 'k' : y === y0 + 1 ? 'b' : 'w')
    }
  }
  fixer(g, x0 + 1, y0 - 1, 'V')
  fixer(g, x0 + 2, y0 - 2, 'V')
  fixer(g, x0 + 1, y0 + 5, 's')
  fixer(g, x0 + 2, y0 + 5, 's')
  // La main qui pendait le long du corps est celle qui tient la tasse.
  if (vue === 'face') fixer(g, 12 + ecart, 17, 'd')
  else for (const x of [8, 9]) fixer(g, x, 17, 'c')
}

function composer(a: Apparence, vue: Vue, pose: PoseBase, cligne: boolean): Grille {
  const g = grilleVide()
  const tete = vue === 'face' ? TETE_FACE : vue === 'dos' ? TETE_DOS : TETE_PROFIL
  const corps =
    a.silhouette === 'forte'
      ? CORPS_FORT[vue]
      : vue === 'face'
        ? CORPS_FACE
        : vue === 'dos'
          ? CORPS_DOS
          : CORPS_PROFIL
  // Les bras d'un buste fort sont un pixel plus loin du centre : les mains et les coudes aussi.
  const ecart = a.silhouette === 'forte' ? 1 : 0
  poser(g, tete)
  poser(g, corps, 12)
  const assis =
    pose === 'assis' ||
    pose === 'tape0' ||
    pose === 'tape1' ||
    pose === 'etire' ||
    pose === 'baille' ||
    pose === 'tasse'
  const brasOccupes =
    pose === 'etire' || pose === 'baille' || pose === 'tasse' || pose === 'debout-tasse'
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
    if (assis && !brasOccupes) {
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
      fixer(g, 3 - ecart, 16, 's')
      fixer(g, 3 - ecart, 17, 'k')
    } else if (pose === 'marche2') {
      fixer(g, 12 + ecart, 16, 's')
      fixer(g, 12 + ecart, 17, 'k')
    }
    if (a.chemise !== null && vue === 'face') {
      fixer(g, 6, 12, 'v')
      fixer(g, 9, 12, 'v')
      for (const y of [13, 14, 15, 16]) for (const x of [6, 7, 8, 9]) fixer(g, x, y, 'v')
    }
    if (pose === 'tape0' || pose === 'tape1') {
      // Avant-bras tendus vers le clavier : les mains quittent les flancs, un coude bouge.
      fixer(g, 3 - ecart, 17, 'k')
      fixer(g, 12 + ecart, 17, 'k')
      if (vue === 'face') {
        fixer(g, pose === 'tape0' ? 5 : 6, 16, 's')
        fixer(g, pose === 'tape0' ? 9 : 10, 17, 's')
      }
      const coude = pose === 'tape0' ? 2 - ecart : 13 + ecart
      fixer(g, coude, 15, 'c')
      fixer(g, pose === 'tape0' ? 1 - ecart : 14 + ecart, 15, 'k')
      fixer(g, coude, 16, 'k')
    }
    if (a.cravate !== null && vue === 'face') {
      for (const y of [13, 14, 15, 16]) fixer(g, 7, y, 'T')
      for (const y of [13, 14, 15]) fixer(g, 8, y, 'T')
      fixer(g, 6, 12, 'l')
      fixer(g, 9, 12, 'l')
    }
  }
  poser(g, CHEVELURES[a.coiffure][vue])
  if (a.barbe) poser(g, BARBE[vue])
  if (a.lunettes) poser(g, LUNETTES[vue])
  if (pose === 'etire' || pose === 'baille') brasEtires(g, vue, ecart)
  if (pose === 'baille') boucheOuverte(g, vue)
  if (pose === 'tasse' || pose === 'debout-tasse') tasseALaBouche(g, vue, ecart)
  if (cligne && vue === 'face') {
    fixer(g, 5, 8, 's')
    fixer(g, 10, 8, 's')
  }
  if (a.robe) {
    // Sous le genou, la jupe laisse voir les jambes.
    for (let y = LIGNE_GENOU; y < HAUTEUR_PERSONNAGE; y++) {
      g[y] = g[y].map((lettre) => (lettre === 'p' ? 's' : lettre === 'q' ? 't' : lettre))
    }
  }
  if (a.silhouette === 'grande') {
    // La ligne vide du haut passe au milieu du buste : la tête monte, le buste s'allonge.
    g.splice(0, 1)
    g.splice(LIGNE_BUSTE_ALLONGE, 0, [...g[LIGNE_BUSTE_ALLONGE]])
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
    l: a.cravate !== null ? '#f4f1ea' : eclaircir(a.vetement, 0.3),
    v: a.chemise ?? a.vetement,
    p: a.pantalon,
    q: assombrir(a.pantalon, 0.25),
    f: '#30241f',
    h: a.cheveux,
    H: eclaircir(a.cheveux, 0.28),
    g: assombrir(a.cheveux, 0.25),
    D: melanger(peau.s, a.cheveux, 0.45),
    o: '#3a3440',
    T: a.cravate ?? CRAVATE_ROUGE,
    w: '#f4efe6',
    b: '#6b4426',
    V: 'rgba(255, 255, 255, 0.6)'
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
