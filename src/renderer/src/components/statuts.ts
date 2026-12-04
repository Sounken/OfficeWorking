import type { ActiviteAgent } from '@shared/contrat'

/** Les cinq tons de statut du thème (jetons.css) : fond pastel, point de couleur, texte. */
export type TonStatut = 'succes' | 'neutre' | 'information' | 'attention' | 'danger'

// Classes écrites en entier pour que Tailwind les trouve.
export const CLASSES_TON: Record<TonStatut, { pastille: string; point: string }> = {
  succes: { pastille: 'bg-succes-fond text-succes-texte', point: 'bg-succes-point' },
  neutre: { pastille: 'bg-neutre-fond text-neutre-texte', point: 'bg-neutre-point' },
  information: {
    pastille: 'bg-information-fond text-information-texte',
    point: 'bg-information-point'
  },
  attention: { pastille: 'bg-attention-fond text-attention-texte', point: 'bg-attention-point' },
  danger: { pastille: 'bg-danger-fond text-danger-texte', point: 'bg-danger-point' }
}

export const LIBELLES_ACTIVITE: Record<ActiviteAgent, string> = {
  libre: 'Libre',
  travaille: 'Travaille',
  en_reunion: 'En réunion',
  attend_accord: 'Attend un accord'
}

/** Une activité garde la même couleur partout : avatar, listes, bureau. */
export const TON_ACTIVITE: Record<ActiviteAgent, TonStatut> = {
  libre: 'neutre',
  travaille: 'succes',
  en_reunion: 'information',
  attend_accord: 'attention'
}
