import type { SignalFil } from '@renderer/moteur/fils-lus'

/** La pastille de la colonne pour un fil qu'on ne regarde pas. */
export const SIGNAUX: Record<SignalFil, { libelle: string; point: string }> = {
  attend_accord: { libelle: 'Un agent attend votre accord', point: 'bg-attention-point' },
  non_lu: { libelle: 'Réponse non lue', point: 'bg-information-point' }
}
