import type { TeinteAgent } from './contrat'

/** Couleurs d'un agent, les mêmes dans les listes, les fils et le bureau.
 *  `fond` : aplat pastel ; `texte` : lisible sur le fond (contraste d'au moins 4,5:1). Tous
 *  deux sont des valeurs CSS `light-dark(clair, sombre)` qui suivent le thème de la fenêtre :
 *  ils ne servent qu'en style CSS.
 *  `point` : la couleur franche (pastille, vêtement du personnage), la même dans les deux
 *  thèmes, car le dessin du bureau garde ses couleurs. */
export interface CouleursTeinte {
  fond: string
  point: string
  texte: string
}

// En sombre, les couleurs de la palette Gruvbox « dark soft » (voir jetons.css). Contraste du
// texte sur le fond en sombre : de 4,6:1 (corail, violet, ardoise) à 5,9:1 (ambre). Indigo :
// 7,3:1 en clair, 4,9:1 en sombre.
export const COULEURS_TEINTE: Record<TeinteAgent, CouleursTeinte> = {
  vert: {
    fond: 'light-dark(#eef6e4, #42402c)',
    point: '#72ae2d',
    texte: 'light-dark(#2f6b22, #b8bb26)'
  },
  bleu: {
    fond: 'light-dark(#e8f1fa, #353e3d)',
    point: '#5b9bd5',
    texte: 'light-dark(#2c5f8f, #94b09f)'
  },
  ambre: {
    fond: 'light-dark(#fbf2e2, #4c412d)',
    point: '#e0a43b',
    texte: 'light-dark(#8a5a12, #fabd2f)'
  },
  corail: {
    fond: 'light-dark(#fbeaea, #4b2e2c)',
    point: '#d9706b',
    texte: 'light-dark(#8e3b37, #fb785d)'
  },
  violet: {
    fond: 'light-dark(#f0ebfa, #46383d)',
    point: '#9b7fd4',
    texte: 'light-dark(#5a3f96, #d995a1)'
  },
  turquoise: {
    fond: 'light-dark(#e3f5f3, #3b4138)',
    point: '#4fb3a9',
    texte: 'light-dark(#1f6b63, #8ec07c)'
  },
  rose: {
    fond: 'light-dark(#fbeaf3, #483335)',
    point: '#d977a8',
    texte: 'light-dark(#8f3763, #ec897f)'
  },
  ardoise: {
    fond: 'light-dark(#eceff3, #3e3a37)',
    point: '#7d8ba0',
    texte: 'light-dark(#47546a, #b2a48c)'
  },
  brun: {
    fond: 'light-dark(#f4ede4, #463a2f)',
    point: '#a8794f',
    texte: 'light-dark(#70492a, #e6a26b)'
  },
  // Gruvbox n'a pas d'indigo : le texte sombre est un bleu-lavande adouci, dans son esprit.
  // Plus soutenu et plus foncé que le bleu et le violet, il s'en distingue, même pour un œil
  // qui confond le rouge et le vert. Point : 3,0:1 sur la surface sombre, plus foncé il s'y
  // perdrait.
  indigo: {
    fond: 'light-dark(#e6e9fa, #363747)',
    point: '#6570d4',
    texte: 'light-dark(#2a40a8, #9ea4e0)'
  },
  // Un rouge vin, plus sombre et plus froid que le corail et le rose. Texte : 7,9:1 en clair,
  // 5,8:1 en sombre. Point : 3,0:1 sur la surface sombre, comme l'indigo.
  bordeaux: {
    fond: 'light-dark(#f7e6ea, #4a2f37)',
    point: '#bd5573',
    texte: 'light-dark(#7d2440, #eb9fae)'
  }
}
