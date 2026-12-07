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

// Contraste du texte sur le fond en sombre : de 7,6:1 (corail) à 8,7:1 (ambre).
export const COULEURS_TEINTE: Record<TeinteAgent, CouleursTeinte> = {
  vert: {
    fond: 'light-dark(#eef6e4, #1f2f1d)',
    point: '#72ae2d',
    texte: 'light-dark(#2f6b22, #a3d47a)'
  },
  bleu: {
    fond: 'light-dark(#e8f1fa, #182635)',
    point: '#5b9bd5',
    texte: 'light-dark(#2c5f8f, #9cc5ec)'
  },
  ambre: {
    fond: 'light-dark(#fbf2e2, #2e2615)',
    point: '#e0a43b',
    texte: 'light-dark(#8a5a12, #e8c07a)'
  },
  corail: {
    fond: 'light-dark(#fbeaea, #341f1e)',
    point: '#d9706b',
    texte: 'light-dark(#8e3b37, #eea39f)'
  },
  violet: {
    fond: 'light-dark(#f0ebfa, #2a2340)',
    point: '#9b7fd4',
    texte: 'light-dark(#5a3f96, #c4b2ec)'
  },
  turquoise: {
    fond: 'light-dark(#e3f5f3, #15302d)',
    point: '#4fb3a9',
    texte: 'light-dark(#1f6b63, #8ad3ca)'
  },
  rose: {
    fond: 'light-dark(#fbeaf3, #36202c)',
    point: '#d977a8',
    texte: 'light-dark(#8f3763, #eda5c8)'
  },
  ardoise: {
    fond: 'light-dark(#eceff3, #252a33)',
    point: '#7d8ba0',
    texte: 'light-dark(#47546a, #b7c1d0)'
  }
}
