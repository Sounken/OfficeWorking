import type { TeinteAgent } from './contrat'

/** Couleurs d'un agent, les mêmes dans les listes, les fils et le bureau.
 *  `fond` : aplat pastel ; `point` : la couleur franche (pastille, vêtement du personnage) ;
 *  `texte` : lisible sur le fond (contraste d'au moins 4,5:1). */
export interface CouleursTeinte {
  fond: string
  point: string
  texte: string
}

export const COULEURS_TEINTE: Record<TeinteAgent, CouleursTeinte> = {
  vert: { fond: '#eef6e4', point: '#72ae2d', texte: '#2f6b22' },
  bleu: { fond: '#e8f1fa', point: '#5b9bd5', texte: '#2c5f8f' },
  ambre: { fond: '#fbf2e2', point: '#e0a43b', texte: '#8a5a12' },
  corail: { fond: '#fbeaea', point: '#d9706b', texte: '#8e3b37' },
  violet: { fond: '#f0ebfa', point: '#9b7fd4', texte: '#5a3f96' },
  turquoise: { fond: '#e3f5f3', point: '#4fb3a9', texte: '#1f6b63' },
  rose: { fond: '#fbeaf3', point: '#d977a8', texte: '#8f3763' },
  ardoise: { fond: '#eceff3', point: '#7d8ba0', texte: '#47546a' }
}
