import type { EffortAgent, ModeleAgent, TeinteAgent } from '@shared/contrat'

export const LIBELLES_MODELE: Record<ModeleAgent, string> = {
  'claude-opus-5-6': 'Opus 5.6',
  'claude-sonnet-5-6': 'Sonnet 5.6',
  opus: 'Opus',
  sonnet: 'Sonnet',
  fable: 'Fable'
}

export const LIBELLES_EFFORT: Record<EffortAgent, string> = {
  low: 'Léger',
  medium: 'Moyen',
  high: 'Élevé',
  xhigh: 'Très élevé',
  max: 'Maximal'
}

/** Nom de chaque teinte, pour le lecteur d'écran : la pastille seule ne dit rien. */
export const LIBELLES_TEINTE: Record<TeinteAgent, string> = {
  vert: 'Vert',
  bleu: 'Bleu',
  ambre: 'Ambre',
  corail: 'Corail',
  violet: 'Violet',
  turquoise: 'Turquoise',
  rose: 'Rose',
  ardoise: 'Ardoise',
  brun: 'Brun',
  indigo: 'Indigo',
  bordeaux: 'Bordeaux'
}
